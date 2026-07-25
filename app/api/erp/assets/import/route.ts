import { and, eq } from "drizzle-orm";
import { getDb } from "../../../../../db";
import {
  assetMaintenancePlans,
  assetTypes,
  assetTypeTemplateLinks,
  auditEvents,
  clientSites,
  clients,
  maintenanceAssets,
} from "../../../../../db/schema";
import { parseImportFile, normalizeKey, type ImportRow } from "../../../../../lib/spreadsheet-import";
import { initializeRegulatoryAsset } from "../../../../../lib/regulatory-scheduling";
import {
  canAccessCompany,
  getErpSession,
  resolveTenantScope,
} from "../../../../crm/auth";

const error = (message: string, status = 400) =>
  Response.json({ error: message }, { status });
const clean = (value: unknown, max = 500) =>
  String(value || "").trim().slice(0, max);

const typeAliases: Record<string, string[]> = {
  "PONT-ELEVATEUR": ["pontelevateur", "pont"],
  EXTINCTEUR: ["extincteur"],
  COMPRESSEUR: ["compresseur", "reservoir"],
  "GROUPE-ELECTROGENE": ["groupeelectrogene"],
  "INSTRUMENT-MESURE": ["instrumentmesure", "metrologie"],
  "OUTILLAGE-PNEUMATIQUE": ["outillagepneumatique", "pistoletair"],
  "EQUIPEMENT-LAVAGE": ["equipementlavage", "karcher"],
  "SYSTEME-INCENDIE": ["systemeincendie", "centralincendie"],
  "EQUIPEMENT-ATELIER": ["equipementatelier", "atelier"],
};

function siteCode(name: string) {
  return `IMP-${name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24) || "SITE"}`;
}

function typeFor(row: ImportRow, rows: Array<typeof assetTypes.$inferSelect>) {
  const wanted = normalizeKey(row.assetType);
  return (
    rows.find((type) => normalizeKey(type.code) === wanted) ||
    rows.find((type) => normalizeKey(type.name) === wanted) ||
    rows.find((type) =>
      (typeAliases[type.code] || []).some((alias) =>
        `${normalizeKey(row.name)} ${wanted}`.includes(alias),
      ),
    ) ||
    null
  );
}

function controlFamily(typeCode: string, importedType: string) {
  const families: Record<string, string> = {
    "PONT-ELEVATEUR": "vgp_lifting",
    EXTINCTEUR: "fire_safety",
    COMPRESSEUR: "vgp_pressure",
    "GROUPE-ELECTROGENE": "electrical",
    "INSTRUMENT-MESURE": "metrology",
    "OUTILLAGE-PNEUMATIQUE": "workshop",
    "EQUIPEMENT-LAVAGE": "environment",
    "SYSTEME-INCENDIE": "fire_safety",
    "EQUIPEMENT-ATELIER": "workshop",
  };
  return families[typeCode] || importedType || "workshop";
}

function attributes(row: ImportRow, previous = "{}") {
  let current: Record<string, string> = {};
  try {
    current = JSON.parse(previous || "{}") as Record<string, string>;
  } catch {
    current = {};
  }
  return JSON.stringify({
    ...current,
    ...(row.internalCode ? { "Code interne source": row.internalCode } : {}),
    ...(row.capacity ? { Capacité: row.capacity } : {}),
    ...(row.unit ? { "Unité de mesure": row.unit } : {}),
    "Opération planifiée": row.operation,
    "Périodicité source": row.frequencyLabel,
    ...(row.observations ? { "Observations source": row.observations } : {}),
  });
}

async function upsertPlan(
  assetId: number,
  row: ImportRow,
  templateId: number | null,
) {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(assetMaintenancePlans)
    .where(
      and(
        eq(assetMaintenancePlans.assetId, assetId),
        eq(assetMaintenancePlans.triggerType, row.triggerType),
      ),
    )
    .limit(1);
  const payload = {
    name: `${row.operation || "Maintenance"} · ${row.name}`,
    triggerType: row.triggerType,
    intervalValue: row.intervalValue,
    intervalUnit: row.intervalUnit,
    nextDueValue: row.triggerType === "runtime" ? row.intervalValue : 0,
    nextDueDate: row.nextMaintenance,
    templateId,
    active: true,
  };
  if (existing) {
    await db
      .update(assetMaintenancePlans)
      .set(payload)
      .where(eq(assetMaintenancePlans.id, existing.id));
  } else {
    await db.insert(assetMaintenancePlans).values({ assetId, ...payload });
  }
  let plansCreated = existing ? 0 : 1;
  if (row.secondaryPlan) {
    const [secondary] = await db
      .select()
      .from(assetMaintenancePlans)
      .where(
        and(
          eq(assetMaintenancePlans.assetId, assetId),
          eq(assetMaintenancePlans.name, row.secondaryPlan.name),
        ),
      )
      .limit(1);
    if (!secondary) {
      await db.insert(assetMaintenancePlans).values({
        assetId,
        ...row.secondaryPlan,
        nextDueDate: row.lastMaintenance
          ? new Date(
              new Date(`${row.lastMaintenance}T12:00:00.000Z`).setUTCMonth(
                new Date(`${row.lastMaintenance}T12:00:00.000Z`).getUTCMonth() +
                  row.secondaryPlan.intervalValue,
              ),
            )
              .toISOString()
              .slice(0, 10)
          : "",
        active: true,
      });
      plansCreated += 1;
    }
  }
  return plansCreated;
}

export async function POST(request: Request) {
  const session = await getErpSession();
  if (!session) return error("Accès refusé", 403);
  const form = await request.formData();
  const file = form.get("file");
  const mode = clean(form.get("mode"), 20) || "preview";
  const companyId = Number(form.get("companyId"));
  const clientId = Number(form.get("clientId"));
  const defaultSiteId = Number(form.get("siteId")) || null;
  const selectedAssetTypeId = Number(form.get("assetTypeId")) || null;
  const createSites = clean(form.get("createSites"), 10) !== "false";
  const duplicateMode = clean(form.get("duplicateMode"), 20) || "update";
  if (!(file instanceof File) || !companyId || !clientId)
    return error("Fichier, entreprise et client obligatoires");
  if (file.size <= 0 || file.size > 10 * 1024 * 1024)
    return error("Le fichier doit peser moins de 10 Mo", 413);
  if (!canAccessCompany(session, companyId, "maintenance.write"))
    return error("Import non autorisé", 403);
  const scope = resolveTenantScope(
    session,
    Number(form.get("tenantScopeId")) || null,
  );
  if (!scope.valid || (scope.activeCompanyId && companyId !== scope.activeCompanyId))
    return error("L’import cible un autre tenant", 403);

  const db = getDb();
  const [client] = await db
    .select()
    .from(clients)
    .where(eq(clients.id, clientId))
    .limit(1);
  if (!client || client.companyId !== companyId)
    return error("Le client ne correspond pas à l’entreprise");
  if (defaultSiteId) {
    const [site] = await db
      .select()
      .from(clientSites)
      .where(eq(clientSites.id, defaultSiteId))
      .limit(1);
    if (!site || site.companyId !== companyId)
      return error("Le site ne correspond pas à l’entreprise");
  }
  const parsed = await parseImportFile(file);
  if (parsed.rows.length > 1_000)
    return error("Un import est limité à 1 000 équipements", 413);
  if (mode === "preview") {
    return Response.json({
      preview: {
        filename: parsed.filename,
        format: parsed.format,
        sheetName: parsed.sheetName,
        headerLine: parsed.headerLine,
        headers: parsed.headers,
        validRows: parsed.rows.length,
        ignoredRows: parsed.ignoredRows,
        sites: parsed.sites,
        warnings: parsed.warnings,
        samples: parsed.rows.slice(0, 6).map((row) => ({
          line: row.line,
          code: row.uniqueCode,
          name: row.name,
          site: row.location || "Site par défaut",
          type: row.assetType,
          frequency: row.frequencyLabel,
          status: row.status,
          nextMaintenance: row.nextMaintenance,
        })),
      },
    });
  }

  const [companyTypes, typeLinks] = await Promise.all([
    db.select().from(assetTypes).where(eq(assetTypes.companyId, companyId)),
    db.select().from(assetTypeTemplateLinks),
  ]);
  const selectedType = selectedAssetTypeId
    ? companyTypes.find((type) => type.id === selectedAssetTypeId) || null
    : null;
  if (selectedAssetTypeId && !selectedType)
    return error("Type d’actif invalide");
  const siteRows = await db
    .select()
    .from(clientSites)
    .where(eq(clientSites.companyId, companyId));
  const siteMap = new Map(
    siteRows.map((site) => [normalizeKey(site.name), site]),
  );
  const sourceAliases: Record<string, string> = {
    showroomr: "showroomrenault",
    showroomisuzu: "showroomisuzu",
    refectrer: "refectoirer",
  };
  let sitesCreated = 0;
  if (createSites) {
    for (const sourceName of parsed.sites) {
      const normalized = normalizeKey(sourceName);
      const existing =
        siteMap.get(normalized) ||
        siteMap.get(sourceAliases[normalized] || "");
      if (existing) {
        siteMap.set(normalized, existing);
        continue;
      }
      const [created] = await db
        .insert(clientSites)
        .values({
          companyId,
          primaryContactId: clientId,
          name: sourceName,
          siteCode: siteCode(sourceName),
          siteType: "operational_zone",
          city: "Dakar",
          country: "Sénégal",
          notes: `Site créé automatiquement depuis l’import « ${clean(file.name, 160)} ».`,
        })
        .returning();
      siteMap.set(normalized, created);
      sitesCreated += 1;
    }
  }

  let created = 0;
  let updated = 0;
  let skipped = 0;
  let plansCreated = 0;
  const errors: Array<{ line: number; message: string }> = [];
  for (const row of parsed.rows) {
    try {
      const inferredType = selectedType || typeFor(row, companyTypes);
      const requiredLink = inferredType
        ? typeLinks.find(
            (link) =>
              link.assetTypeId === inferredType.id && Boolean(link.required),
          ) || null
        : null;
      const regulatoryRequired =
        row.regulatoryRequired || Boolean(requiredLink);
      const site =
        siteMap.get(normalizeKey(row.location)) ||
        siteMap.get(sourceAliases[normalizeKey(row.location)] || "") ||
        null;
      const siteId = site?.id || defaultSiteId;
      const [existing] = await db
        .select()
        .from(maintenanceAssets)
        .where(
          and(
            eq(maintenanceAssets.companyId, companyId),
            eq(maintenanceAssets.uniqueCode, row.uniqueCode),
          ),
        )
        .limit(1);
      if (existing && duplicateMode === "skip") {
        skipped += 1;
        continue;
      }
      const assetPayload = {
        clientId,
        companyId,
        siteId,
        assetTypeId: inferredType?.id || null,
        uniqueCode: row.uniqueCode,
        name: row.name,
        assetType: inferredType?.name || row.assetType || "Équipement",
        manufacturer: row.manufacturer,
        model: row.model,
        serialNumber: row.serialNumber,
        location: row.location,
        description: row.observations
          ? `Observation importée : ${row.observations}`
          : "Équipement importé depuis le registre de maintenance.",
        supplierName: row.supplier,
        attributesJson: attributes(row, existing?.attributesJson),
        maintenancePlan: regulatoryRequired ? "regulatory" : "preventive",
        lastMaintenance: row.lastMaintenance,
        nextMaintenance: row.nextMaintenance,
        status: row.status,
        controlFamily: controlFamily(inferredType?.code || "", row.assetType),
        controlFrequencyMonths:
          row.triggerType === "time" && row.intervalValue > 0
            ? row.intervalValue
            : existing?.controlFrequencyMonths || 12,
        regulatoryRequired,
        autoReschedule: true,
        reminderDaysBefore: row.reminderDaysBefore,
        lastControlAt:
          regulatoryRequired && row.triggerType === "time"
            ? row.lastMaintenance
            : existing?.lastControlAt || "",
        nextControlAt:
          regulatoryRequired && row.triggerType === "time"
            ? row.nextMaintenance
            : existing?.nextControlAt || "",
        complianceStatus: "unknown",
      };
      let asset: typeof maintenanceAssets.$inferSelect;
      if (existing) {
        [asset] = await db
          .update(maintenanceAssets)
          .set(assetPayload)
          .where(eq(maintenanceAssets.id, existing.id))
          .returning();
        updated += 1;
      } else {
        [asset] = await db
          .insert(maintenanceAssets)
          .values({
            ...assetPayload,
            qrToken: crypto.randomUUID().replaceAll("-", ""),
          })
          .returning();
        created += 1;
      }
      if (
        regulatoryRequired &&
        row.triggerType === "time" &&
        row.nextMaintenance
      ) {
        await initializeRegulatoryAsset(
          db,
          asset,
          session.user.email,
          row.nextMaintenance,
        );
      }
      plansCreated += await upsertPlan(
        asset.id,
        row,
        requiredLink?.templateId || null,
      );
    } catch (reason) {
      errors.push({
        line: row.line,
        message:
          reason instanceof Error
            ? reason.message.slice(0, 240)
            : "Ligne invalide",
      });
    }
  }
  await db.insert(auditEvents).values({
    entityType: "company",
    entityId: companyId,
    action: "assets_spreadsheet_imported",
    actor: session.user.email.toLowerCase(),
    metadataJson: JSON.stringify({
      created,
      updated,
      skipped,
      plansCreated,
      sitesCreated,
      errors: errors.length,
      filename: file.name,
      format: parsed.format,
    }),
  });
  return Response.json(
    {
      created,
      updated,
      skipped,
      plansCreated,
      sitesCreated,
      errors,
    },
    { status: created || updated ? 201 : errors.length ? 400 : 200 },
  );
}
