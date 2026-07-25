import { and, desc, eq, gte, inArray } from "drizzle-orm";
import { getDb } from "../../../../db";
import {
  assetActions,
  assetMaintenancePlans,
  assetObservations,
  assetTypes,
  assetTypeTemplateLinks,
  assetUsageReadings,
  attachments,
  auditEvents,
  clientSites,
  clients,
  companies,
  inspectionRuns,
  inspectionTemplates,
  interventions,
  maintenanceAssets,
  notifications,
} from "../../../../db/schema";
import { canAccessEntity } from "../../../../lib/entity-access";
import {
  initializeRegulatoryAsset,
  regulatoryScheduleStatus,
} from "../../../../lib/regulatory-scheduling";
import {
  canAccessCompany,
  companyIdsFor,
  getErpSession,
  resolveTenantScope,
  type ErpSession,
} from "../../../crm/auth";

const error = (message: string, status = 400) =>
  Response.json({ error: message }, { status });
const clean = (value: unknown, max = 500) =>
  String(value || "").trim().slice(0, max);
const integer = (value: unknown) => Math.max(0, Math.round(Number(value) || 0));
const oneOf = (value: unknown, values: string[], fallback: string) =>
  values.includes(String(value)) ? String(value) : fallback;
const boolean = (value: unknown, fallback = false) => {
  if (value === undefined || value === null || value === "") return fallback;
  return value === true || ["true", "1", "yes", "oui"].includes(String(value).toLowerCase());
};
const isoDate = (value: unknown) => clean(value, 30).slice(0, 10);
const assetCode = () =>
  `AST-${new Date().getFullYear()}-${String(Date.now()).slice(-7)}`;

async function audit(
  assetId: number,
  action: string,
  session: ErpSession,
  metadata: Record<string, unknown> = {},
) {
  await getDb().insert(auditEvents).values({
    entityType: "asset",
    entityId: assetId,
    action,
    actor: session.user.email.toLowerCase(),
    metadataJson: JSON.stringify(metadata),
  });
}

async function canWriteAsset(session: ErpSession, assetId: number) {
  return canAccessEntity(session, "asset", assetId, "maintenance.write");
}

export async function GET(request: Request) {
  const session = await getErpSession();
  if (!session) return error("Accès refusé", 403);
  const db = getDb();
  const url = new URL(request.url);
  const assetId = Number(url.searchParams.get("assetId"));
  const scope = resolveTenantScope(
    session,
    Number(url.searchParams.get("tenantId")) || null,
  );
  if (!scope.valid) return error("Tenant hors de votre périmètre", 403);

  if (assetId) {
    if (!(await canAccessEntity(session, "asset", assetId, "maintenance.read")))
      return error("Actif hors de votre périmètre", 403);
    const [asset] = await db
      .select()
      .from(maintenanceAssets)
      .where(eq(maintenanceAssets.id, assetId))
      .limit(1);
    if (!asset) return error("Actif introuvable", 404);
    if (
      scope.activeCompanyId &&
      asset.companyId !== scope.activeCompanyId
    )
      return error("Cet actif appartient à un autre tenant", 403);
    const [type, client, site, actions, observations, plans, usage, inspections, upcomingInterventions, files, auditRows] =
      await Promise.all([
        asset.assetTypeId
          ? db.select().from(assetTypes).where(eq(assetTypes.id, asset.assetTypeId)).limit(1)
          : Promise.resolve([]),
        db.select().from(clients).where(eq(clients.id, asset.clientId)).limit(1),
        asset.siteId
          ? db.select().from(clientSites).where(eq(clientSites.id, asset.siteId)).limit(1)
          : Promise.resolve([]),
        db.select().from(assetActions).where(eq(assetActions.assetId, assetId)).orderBy(desc(assetActions.id)),
        db.select().from(assetObservations).where(eq(assetObservations.assetId, assetId)).orderBy(desc(assetObservations.id)),
        db.select().from(assetMaintenancePlans).where(eq(assetMaintenancePlans.assetId, assetId)).orderBy(desc(assetMaintenancePlans.id)),
        db.select().from(assetUsageReadings).where(eq(assetUsageReadings.assetId, assetId)).orderBy(desc(assetUsageReadings.capturedAt)).limit(100),
        db.select({ run: inspectionRuns, templateName: inspectionTemplates.name })
          .from(inspectionRuns)
          .innerJoin(inspectionTemplates, eq(inspectionRuns.templateId, inspectionTemplates.id))
          .where(eq(inspectionRuns.assetId, assetId))
          .orderBy(desc(inspectionRuns.id))
          .limit(50),
        db.select().from(interventions)
          .where(and(eq(interventions.assetId, assetId), eq(interventions.autoScheduled, true)))
          .orderBy(interventions.scheduledAt),
        db.select().from(attachments).where(and(eq(attachments.entityType, "asset"), eq(attachments.entityId, assetId))).orderBy(desc(attachments.id)),
        db.select().from(auditEvents).where(and(eq(auditEvents.entityType, "asset"), eq(auditEvents.entityId, assetId))).orderBy(desc(auditEvents.id)).limit(100),
      ]);
    return Response.json({
      serverNow: new Date().toISOString(),
      asset,
      assetType: type[0] || null,
      client: client[0] || null,
      site: site[0] || null,
      actions,
      observations,
      plans,
      usage,
      inspections: inspections.map((entry) => ({ ...entry.run, templateName: entry.templateName })),
      upcomingInterventions: upcomingInterventions.filter((row) => !["completed", "cancelled"].includes(row.status)),
      attachments: files.map((file) => ({ ...file, url: `/api/erp/files/${file.id}` })),
      auditEvents: auditRows,
    });
  }

  const companyIds = scope.activeCompanyId
    ? [scope.activeCompanyId]
    : session.isSuperAdmin
      ? []
      : companyIdsFor(session);
  if (!session.isSuperAdmin && !companyIds.length) return error("Aucun périmètre entreprise", 403);
  const companyFilter = session.isSuperAdmin && !scope.activeCompanyId
    ? undefined
    : inArray(maintenanceAssets.companyId, companyIds);
  const typeFilter = session.isSuperAdmin && !scope.activeCompanyId
    ? undefined
    : inArray(assetTypes.companyId, companyIds);
  const assets = await db
    .select()
    .from(maintenanceAssets)
    .where(companyFilter)
    .orderBy(desc(maintenanceAssets.id));
  const ids = assets.map((asset) => asset.id);
  const cutoff = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const [types, templates, typeLinks, companyRows, siteRows, actionRows, inspectionRows, planRows, scheduledRows] =
    await Promise.all([
      db.select().from(assetTypes).where(typeFilter).orderBy(assetTypes.name),
      db.select().from(inspectionTemplates).where(eq(inspectionTemplates.active, true)).orderBy(inspectionTemplates.name),
      db.select().from(assetTypeTemplateLinks),
      session.isSuperAdmin && !scope.activeCompanyId
        ? db.select().from(companies).orderBy(companies.name)
        : db.select().from(companies).where(inArray(companies.id, companyIds)).orderBy(companies.name),
      session.isSuperAdmin && !scope.activeCompanyId
        ? db.select().from(clientSites).orderBy(clientSites.name)
        : db.select().from(clientSites).where(inArray(clientSites.companyId, companyIds)).orderBy(clientSites.name),
      ids.length
        ? db.select().from(assetActions).where(inArray(assetActions.assetId, ids)).orderBy(desc(assetActions.id))
        : Promise.resolve([]),
      ids.length
        ? db.select().from(inspectionRuns).where(and(inArray(inspectionRuns.assetId, ids), gte(inspectionRuns.completedAt, cutoff))).orderBy(desc(inspectionRuns.id))
        : Promise.resolve([]),
      ids.length
        ? db.select().from(assetMaintenancePlans).where(inArray(assetMaintenancePlans.assetId, ids)).orderBy(desc(assetMaintenancePlans.id))
        : Promise.resolve([]),
      ids.length
        ? db.select().from(interventions).where(and(inArray(interventions.assetId, ids), eq(interventions.autoScheduled, true))).orderBy(interventions.scheduledAt)
        : Promise.resolve([]),
    ]);
  const visibleTypeIds = new Set(types.map((type) => type.id));
  const activeSchedules = scheduledRows.filter((row) => !["completed", "cancelled"].includes(row.status));
  const scheduleByAsset = new Map<number, (typeof activeSchedules)[number]>();
  activeSchedules.forEach((row) => {
    if (row.assetId && !scheduleByAsset.has(row.assetId)) scheduleByAsset.set(row.assetId, row);
  });
  const enrichedAssets = assets.map((asset) => {
    const nextIntervention = scheduleByAsset.get(asset.id) || null;
    const due = asset.nextControlAt ? new Date(asset.nextControlAt).getTime() : NaN;
    return {
      ...asset,
      scheduleStatus: asset.regulatoryRequired
        ? regulatoryScheduleStatus(asset.nextControlAt, Boolean(nextIntervention), asset.reminderDaysBefore)
        : "not_required",
      daysRemaining: Number.isFinite(due) ? Math.ceil((due - Date.now()) / 86_400_000) : null,
      nextInterventionId: nextIntervention?.id || null,
      nextInterventionAt: nextIntervention?.scheduledAt || "",
      nextInterventionStatus: nextIntervention?.status || "",
    };
  });
  const regulatoryAssets = enrichedAssets.filter((asset) => asset.regulatoryRequired);
  for (const asset of regulatoryAssets.filter((row) => ["due_soon", "overdue"].includes(row.scheduleStatus))) {
    const statusLabel = asset.scheduleStatus === "overdue" ? "en retard" : "bientôt à échéance";
    await db.insert(notifications).values({
      companyId: asset.companyId,
      userEmail: session.user.email.toLowerCase(),
      title: asset.scheduleStatus === "overdue" ? "Contrôle réglementaire en retard" : "Contrôle réglementaire bientôt dû",
      message: `${asset.name} · ${statusLabel} · ${asset.nextControlAt.slice(0, 10)}`,
      type: asset.scheduleStatus === "overdue" ? "critical" : "warning",
      entityType: "asset",
      entityId: asset.id,
      dedupeKey: `regulatory-alert:${asset.id}:${asset.scheduleStatus}:${asset.nextControlAt.slice(0, 10)}:${session.user.email.toLowerCase()}`,
    }).onConflictDoNothing();
  }
  return Response.json({
    assets: enrichedAssets,
    assetTypes: types,
    templates,
    typeTemplateLinks: typeLinks.filter((link) => visibleTypeIds.has(link.assetTypeId)),
    companies: companyRows,
    sites: siteRows,
    actions: actionRows,
    inspections: inspectionRows,
    plans: planRows,
    schedule: regulatoryAssets,
    kpis: {
      totalAssets: assets.length,
      openActions: actionRows.filter((action) => action.status !== "completed").length,
      inspections30d: inspectionRows.length,
      regulatoryAssets: regulatoryAssets.length,
      dueSoonControls: regulatoryAssets.filter((asset) => asset.scheduleStatus === "due_soon").length,
      overdueControls: regulatoryAssets.filter((asset) => asset.scheduleStatus === "overdue").length,
      autoScheduledControls: regulatoryAssets.filter((asset) => asset.nextInterventionId).length,
    },
    onboarding: {
      types: types.length > 0,
      assets: assets.length > 0,
      templates: typeLinks.some((link) => visibleTypeIds.has(link.assetTypeId)),
    },
  });
}

export async function POST(request: Request) {
  const session = await getErpSession();
  if (!session) return error("Accès refusé", 403);
  const db = getDb();
  const payload = (await request.json()) as Record<string, unknown>;
  const action = clean(payload.action, 60);
  const scope = resolveTenantScope(
    session,
    Number(payload.tenantScopeId) || null,
  );
  if (!scope.valid) return error("Tenant hors de votre périmètre", 403);

  if (action === "createType") {
    const companyId = Number(payload.companyId);
    const name = clean(payload.name, 120);
    const code = clean(payload.code, 60).toUpperCase().replace(/[^A-Z0-9_-]+/g, "-");
    if (!companyId || !name || !code) return error("Entreprise, code et nom obligatoires");
    if (scope.activeCompanyId && companyId !== scope.activeCompanyId)
      return error("Ce type appartient à un autre tenant", 403);
    if (!canAccessCompany(session, companyId, "maintenance.write")) return error("Création non autorisée", 403);
    const fields = Array.isArray(payload.fields)
      ? payload.fields.map((field) => clean(field, 80)).filter(Boolean).slice(0, 30)
      : clean(payload.fields, 1000).split(/[,;\n]/).map((field) => field.trim()).filter(Boolean).slice(0, 30);
    const [row] = await db.insert(assetTypes).values({
      companyId,
      code,
      name,
      icon: oneOf(payload.icon, ["equipment", "fire", "lifting", "energy", "vehicle", "other"], "equipment"),
      description: clean(payload.description, 1000),
      fieldsJson: JSON.stringify(fields),
    }).returning();
    return Response.json({ row }, { status: 201 });
  }

  if (action === "linkTemplate") {
    const assetTypeId = Number(payload.assetTypeId);
    const templateId = Number(payload.templateId);
    const [type] = assetTypeId ? await db.select().from(assetTypes).where(eq(assetTypes.id, assetTypeId)).limit(1) : [];
    if (!type || !templateId) return error("Type d’actif et modèle obligatoires");
    if (scope.activeCompanyId && type.companyId !== scope.activeCompanyId)
      return error("Ce type appartient à un autre tenant", 403);
    if (!canAccessCompany(session, type.companyId, "maintenance.write")) return error("Association non autorisée", 403);
    const [row] = await db.insert(assetTypeTemplateLinks).values({ assetTypeId, templateId, required: payload.required !== false }).onConflictDoNothing().returning();
    return Response.json({ row: row || null }, { status: 201 });
  }

  if (action === "createAsset") {
    const clientId = Number(payload.clientId);
    const siteId = Number(payload.siteId) || null;
    const assetTypeId = Number(payload.assetTypeId) || null;
    const name = clean(payload.name, 220);
    const [client] = clientId ? await db.select().from(clients).where(eq(clients.id, clientId)).limit(1) : [];
    if (!client?.companyId || !name) return error("Client et désignation obligatoires");
    if (scope.activeCompanyId && client.companyId !== scope.activeCompanyId)
      return error("Ce client appartient à un autre tenant", 403);
    if (!canAccessCompany(session, client.companyId, "maintenance.write")) return error("Création non autorisée", 403);
    if (siteId) {
      const [site] = await db.select().from(clientSites).where(eq(clientSites.id, siteId)).limit(1);
      if (!site || site.companyId !== client.companyId) return error("Le site ne correspond pas à l’entreprise");
    }
    let typeName = clean(payload.assetType, 80) || "equipment";
    let inferredRegulatory = false;
    if (assetTypeId) {
      const [type] = await db.select().from(assetTypes).where(eq(assetTypes.id, assetTypeId)).limit(1);
      if (!type || type.companyId !== client.companyId) return error("Type d’actif invalide");
      typeName = type.name;
      const [requiredTemplate] = await db
        .select({ id: assetTypeTemplateLinks.id })
        .from(assetTypeTemplateLinks)
        .where(and(eq(assetTypeTemplateLinks.assetTypeId, assetTypeId), eq(assetTypeTemplateLinks.required, true)))
        .limit(1);
      inferredRegulatory = Boolean(requiredTemplate);
    }
    const regulatoryRequired = boolean(payload.regulatoryRequired, inferredRegulatory);
    const autoReschedule = boolean(payload.autoReschedule, true);
    const controlFrequencyMonths = Math.min(60, Math.max(1, integer(payload.controlFrequencyMonths) || 12));
    const requestedDueDate = isoDate(payload.nextControlAt || payload.nextMaintenance);
    const [row] = await db.insert(maintenanceAssets).values({
      clientId,
      companyId: client.companyId,
      siteId,
      assetTypeId,
      uniqueCode: clean(payload.uniqueCode, 80) || assetCode(),
      name,
      assetType: typeName,
      manufacturer: clean(payload.manufacturer, 100),
      model: clean(payload.model, 100),
      serialNumber: clean(payload.serialNumber, 100),
      location: clean(payload.location, 200),
      status: oneOf(payload.status, ["operational", "maintenance", "attention", "out_of_service", "archived"], "operational"),
      maintenancePlan: regulatoryRequired ? "regulatory" : "preventive",
      controlFrequencyMonths,
      regulatoryRequired,
      autoReschedule,
      reminderDaysBefore: Math.min(180, Math.max(1, integer(payload.reminderDaysBefore) || 30)),
      nextControlAt: requestedDueDate,
      qrToken: crypto.randomUUID().replaceAll("-", ""),
    }).returning();
    await initializeRegulatoryAsset(db, row, session.user.email, requestedDueDate);
    await audit(row.id, "created", session, { source: "asset_management" });
    return Response.json({ row }, { status: 201 });
  }

  const assetId = Number(payload.assetId || payload.id);
  if (!assetId) return error("Actif invalide");
  if (!(await canWriteAsset(session, assetId))) return error("Modification non autorisée", 403);
  if (scope.activeCompanyId) {
    const [scopedAsset] = await db
      .select({ companyId: maintenanceAssets.companyId })
      .from(maintenanceAssets)
      .where(eq(maintenanceAssets.id, assetId))
      .limit(1);
    if (!scopedAsset || scopedAsset.companyId !== scope.activeCompanyId)
      return error("Cet actif appartient à un autre tenant", 403);
  }

  if (action === "updateAsset") {
    const [current] = await db.select().from(maintenanceAssets).where(eq(maintenanceAssets.id, assetId)).limit(1);
    if (!current) return error("Actif introuvable", 404);
    const fields = payload.attributes && typeof payload.attributes === "object" ? payload.attributes : {};
    await db.update(maintenanceAssets).set({
      name: clean(payload.name, 220) || current.name,
      uniqueCode: clean(payload.uniqueCode, 80) || current.uniqueCode,
      manufacturer: clean(payload.manufacturer, 100),
      model: clean(payload.model, 100),
      serialNumber: clean(payload.serialNumber, 100),
      location: clean(payload.location, 200),
      description: clean(payload.description, 3000),
      supplierName: clean(payload.supplierName, 160),
      acquisitionDate: isoDate(payload.acquisitionDate),
      commissioningDate: isoDate(payload.commissioningDate),
      warrantyExpiresAt: isoDate(payload.warrantyExpiresAt),
      purchasePriceXof: integer(payload.purchasePriceXof),
      latitude: clean(payload.latitude, 30),
      longitude: clean(payload.longitude, 30),
      attributesJson: JSON.stringify(fields),
      status: oneOf(payload.status, ["operational", "maintenance", "attention", "out_of_service", "archived"], current.status),
      regulatoryRequired: boolean(payload.regulatoryRequired, current.regulatoryRequired),
      autoReschedule: boolean(payload.autoReschedule, current.autoReschedule),
      controlFrequencyMonths: Math.min(60, Math.max(1, integer(payload.controlFrequencyMonths) || current.controlFrequencyMonths || 12)),
      reminderDaysBefore: Math.min(180, Math.max(1, integer(payload.reminderDaysBefore) || current.reminderDaysBefore || 30)),
      nextControlAt: isoDate(payload.nextControlAt) || current.nextControlAt,
    }).where(eq(maintenanceAssets.id, assetId));
    const [updated] = await db.select().from(maintenanceAssets).where(eq(maintenanceAssets.id, assetId)).limit(1);
    if (updated?.regulatoryRequired && updated.autoReschedule)
      await initializeRegulatoryAsset(db, updated, session.user.email, updated.nextControlAt);
    await audit(assetId, "updated", session, { fields: Object.keys(payload) });
    return Response.json({ ok: true });
  }

  if (action === "createAction") {
    const title = clean(payload.title, 220);
    if (!title) return error("Le titre de l’action est obligatoire");
    const [row] = await db.insert(assetActions).values({
      assetId,
      actionType: oneOf(payload.actionType, ["maintenance", "inspection", "corrective", "document", "other"], "maintenance"),
      title,
      description: clean(payload.description, 2000),
      priority: oneOf(payload.priority, ["low", "normal", "high", "critical"], "normal"),
      assignedTo: clean(payload.assignedTo, 160),
      dueDate: isoDate(payload.dueDate),
    }).returning();
    await audit(assetId, "action_created", session, { actionId: row.id });
    return Response.json({ row }, { status: 201 });
  }

  if (action === "completeAction") {
    const actionId = Number(payload.actionId);
    const [row] = actionId ? await db.select().from(assetActions).where(and(eq(assetActions.id, actionId), eq(assetActions.assetId, assetId))).limit(1) : [];
    if (!row) return error("Action introuvable", 404);
    await db.update(assetActions).set({ status: "completed", completedAt: new Date().toISOString() }).where(eq(assetActions.id, actionId));
    await audit(assetId, "action_completed", session, { actionId });
    return Response.json({ ok: true });
  }

  if (action === "createObservation") {
    const title = clean(payload.title, 220);
    if (!title) return error("Le titre de l’observation est obligatoire");
    const offlineId = clean(payload.offlineId || request.headers.get("X-EEG-Offline-Id"), 100) || null;
    if (offlineId) {
      const [existing] = await db.select().from(assetObservations).where(eq(assetObservations.offlineId, offlineId)).limit(1);
      if (existing) return Response.json({ row: existing, duplicate: true });
    }
    const [row] = await db.insert(assetObservations).values({
      assetId,
      category: oneOf(payload.category, ["danger", "celebration", "material_damage", "near_miss", "incident", "quality", "maintenance"], "maintenance"),
      title,
      description: clean(payload.description, 3000),
      severity: oneOf(payload.severity, ["low", "medium", "high", "critical"], "medium"),
      reportedBy: session.user.email.toLowerCase(),
      offlineId,
    }).returning();
    await audit(assetId, "observation_reported", session, { observationId: row.id, category: row.category });
    return Response.json({ row }, { status: 201 });
  }

  if (action === "resolveObservation") {
    const observationId = Number(payload.observationId);
    const [row] = observationId ? await db.select().from(assetObservations).where(and(eq(assetObservations.id, observationId), eq(assetObservations.assetId, assetId))).limit(1) : [];
    if (!row) return error("Observation introuvable", 404);
    await db.update(assetObservations).set({ status: "resolved", resolution: clean(payload.resolution, 2000), resolvedAt: new Date().toISOString() }).where(eq(assetObservations.id, observationId));
    await audit(assetId, "observation_resolved", session, { observationId });
    return Response.json({ ok: true });
  }

  if (action === "createMaintenancePlan") {
    const name = clean(payload.name, 180);
    if (!name) return error("Le nom du plan est obligatoire");
    const triggerType = oneOf(payload.triggerType, ["time", "runtime", "odometer", "condition"], "time");
    const intervalValue = triggerType === "condition" ? integer(payload.intervalValue) : Math.max(1, integer(payload.intervalValue));
    const [row] = await db.insert(assetMaintenancePlans).values({
      assetId,
      name,
      triggerType,
      intervalValue,
      intervalUnit: triggerType === "time" ? oneOf(payload.intervalUnit, ["days", "weeks", "months", "years"], "months") : triggerType === "runtime" ? "heures" : triggerType === "odometer" ? "km" : "au besoin",
      nextDueValue: integer(payload.nextDueValue),
      nextDueDate: isoDate(payload.nextDueDate),
      templateId: Number(payload.templateId) || null,
    }).returning();
    await audit(assetId, "maintenance_plan_created", session, { planId: row.id });
    return Response.json({ row }, { status: 201 });
  }

  if (action === "recordUsage") {
    const readingType = oneOf(payload.readingType, ["runtime", "odometer", "cycles"], "runtime");
    const value = integer(payload.value);
    const [row] = await db.insert(assetUsageReadings).values({
      assetId,
      readingType,
      value,
      unit: clean(payload.unit, 30) || (readingType === "odometer" ? "km" : readingType === "cycles" ? "cycles" : "heures"),
      source: oneOf(payload.source, ["manual", "inspection", "sensor", "import"], "manual"),
      note: clean(payload.note, 1000),
      capturedAt: clean(payload.capturedAt, 40) || new Date().toISOString(),
      recordedBy: session.user.email.toLowerCase(),
    }).returning();
    const plans = await db.select().from(assetMaintenancePlans).where(and(eq(assetMaintenancePlans.assetId, assetId), eq(assetMaintenancePlans.active, true), eq(assetMaintenancePlans.triggerType, readingType)));
    for (const plan of plans) {
      const due = plan.nextDueValue > 0 && value >= plan.nextDueValue;
      await db.update(assetMaintenancePlans).set({ lastReading: value, ...(due ? { nextDueValue: value + plan.intervalValue } : {}) }).where(eq(assetMaintenancePlans.id, plan.id));
      if (due) {
        const [open] = await db.select().from(assetActions).where(and(eq(assetActions.assetId, assetId), eq(assetActions.sourceType, "maintenance_plan"), eq(assetActions.sourceId, plan.id), eq(assetActions.status, "open"))).limit(1);
        if (!open) await db.insert(assetActions).values({ assetId, actionType: "maintenance", title: `Maintenance requise · ${plan.name}`, priority: "high", sourceType: "maintenance_plan", sourceId: plan.id });
      }
    }
    await audit(assetId, "usage_recorded", session, { readingId: row.id, readingType, value });
    return Response.json({ row }, { status: 201 });
  }

  return error("Action non prise en charge", 404);
}
