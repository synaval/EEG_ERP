import { desc, eq, gt } from "drizzle-orm";
import { getDb } from "../../../db";
import {
  auditEvents,
  clientSites,
  clients,
  companies,
  deals,
  documents,
  documentLines,
  employees,
  expenseEntries,
  exportJobs,
  fleetVehicles,
  hseEvents,
  interventions,
  inspectionRuns,
  interventionDocuments,
  inventoryItems,
  inventoryMovements,
  journalEntries,
  journalLines,
  ledgerAccounts,
  leaveRequests,
  maintenanceAssets,
  maintenanceWorkOrders,
  notifications,
  offlineOperationReceipts,
  payments,
  projectTasks,
  projects,
  procurementConsultations,
  purchaseOrders,
  qualityRecords,
  quoteRequests,
  quoteDecisions,
  salesOrders,
  serviceTickets,
  suppliers,
  syncConnectors,
  syncRuns,
  timeEntries,
  workOrders,
} from "../../../db/schema";
import {
  getErpSession,
  resolveTenantScope,
} from "../../crm/auth";
import { initializeRegulatoryAsset } from "../../../lib/regulatory-scheduling";

const error = (message: string, status = 400) =>
  Response.json({ error: message }, { status });
const clean = (value: unknown, max = 500) =>
  String(value || "")
    .trim()
    .slice(0, max);
const integer = (value: unknown) => Math.max(0, Math.round(Number(value) || 0));
const bounded = (value: unknown, max = 100) => Math.min(max, integer(value));
const ref = (prefix: string) =>
  `${prefix}-${new Date().getFullYear()}-${String(Date.now()).slice(-7)}`;
const allowed = (value: unknown, values: string[], fallback: string) =>
  values.includes(String(value)) ? String(value) : fallback;
const boolean = (value: unknown, fallback = false) => {
  if (value === undefined || value === null || value === "") return fallback;
  return value === true || ["true", "1", "yes", "oui"].includes(String(value).toLowerCase());
};
type Cursor = Record<string, number>;

function parseCursor(value: string): Cursor {
  try {
    const parsed = JSON.parse(value) as Record<string, unknown>;
    return Object.fromEntries(
      Object.entries(parsed).map(([key, entry]) => [
        key,
        Math.max(0, Number(entry) || 0),
      ]),
    );
  } catch {
    return {};
  }
}

function advanceCursor(cursor: Cursor, key: string, rows: { id: number }[]) {
  return Math.max(cursor[key] || 0, ...rows.map((row) => row.id), 0);
}

async function collectSyncRows(
  db: ReturnType<typeof getDb>,
  group: string,
  cursor: Cursor,
) {
  if (group === "crm") {
    const [companyRows, clientRows, siteRows] = await Promise.all([
      db
        .select({ id: companies.id })
        .from(companies)
        .where(gt(companies.id, cursor.companies || 0)),
      db
        .select({ id: clients.id })
        .from(clients)
        .where(gt(clients.id, cursor.clients || 0)),
      db
        .select({ id: clientSites.id })
        .from(clientSites)
        .where(gt(clientSites.id, cursor.clientSites || 0)),
    ]);
    return {
      count: companyRows.length + clientRows.length + siteRows.length,
      cursor: {
        companies: advanceCursor(cursor, "companies", companyRows),
        clients: advanceCursor(cursor, "clients", clientRows),
        clientSites: advanceCursor(cursor, "clientSites", siteRows),
      },
      message: `${companyRows.length} comptes · ${clientRows.length} contacts · ${siteRows.length} sites`,
    };
  }
  if (group === "operations") {
    const [projectRows, interventionRows, assetRows] = await Promise.all([
      db
        .select({ id: projects.id })
        .from(projects)
        .where(gt(projects.id, cursor.projects || 0)),
      db
        .select({ id: interventions.id })
        .from(interventions)
        .where(gt(interventions.id, cursor.interventions || 0)),
      db
        .select({ id: maintenanceAssets.id })
        .from(maintenanceAssets)
        .where(gt(maintenanceAssets.id, cursor.assets || 0)),
    ]);
    return {
      count: projectRows.length + interventionRows.length + assetRows.length,
      cursor: {
        projects: advanceCursor(cursor, "projects", projectRows),
        interventions: advanceCursor(cursor, "interventions", interventionRows),
        assets: advanceCursor(cursor, "assets", assetRows),
      },
      message: `${projectRows.length} projets · ${interventionRows.length} interventions · ${assetRows.length} actifs`,
    };
  }
  if (group === "hse") {
    const [hseRows, qualityRows] = await Promise.all([
      db
        .select({ id: hseEvents.id })
        .from(hseEvents)
        .where(gt(hseEvents.id, cursor.hseEvents || 0)),
      db
        .select({ id: qualityRecords.id })
        .from(qualityRecords)
        .where(gt(qualityRecords.id, cursor.qualityRecords || 0)),
    ]);
    return {
      count: hseRows.length + qualityRows.length,
      cursor: {
        hseEvents: advanceCursor(cursor, "hseEvents", hseRows),
        qualityRecords: advanceCursor(cursor, "qualityRecords", qualityRows),
      },
      message: `${hseRows.length} événements HSE · ${qualityRows.length} contrôles qualité`,
    };
  }
  throw new Error("Groupe de ressources non pris en charge");
}

async function mutationCompanyId(
  db: ReturnType<typeof getDb>,
  action: string,
  payload: Record<string, unknown>,
): Promise<number | null> {
  const explicit = Number(payload.companyId);
  if (explicit) return explicit;
  const pickClient = async (id: number) => {
    const [row] = id ? await db.select({ companyId: clients.companyId }).from(clients).where(eq(clients.id, id)).limit(1) : [];
    return row?.companyId ?? null;
  };
  const pickProject = async (id: number) => {
    const [row] = id ? await db.select({ companyId: projects.companyId }).from(projects).where(eq(projects.id, id)).limit(1) : [];
    return row?.companyId ?? null;
  };
  const pickIntervention = async (id: number) => {
    const [row] = id ? await db.select({ companyId: interventions.companyId }).from(interventions).where(eq(interventions.id, id)).limit(1) : [];
    return row?.companyId ?? null;
  };
  if (Number(payload.clientId)) return pickClient(Number(payload.clientId));
  if (Number(payload.interventionId)) return pickIntervention(Number(payload.interventionId));
  if (Number(payload.projectId)) return pickProject(Number(payload.projectId));
  if (Number(payload.documentId)) {
    const [row] = await db.select({ companyId: documents.companyId, clientId: documents.clientId }).from(documents).where(eq(documents.id, Number(payload.documentId))).limit(1);
    return row?.companyId ?? (row?.clientId ? pickClient(row.clientId) : null);
  }
  const id = Number(payload.id);
  if (!id) return null;
  if (action.includes("Company")) return id;
  if (action.includes("Deal")) {
    const [row] = await db.select({ clientId: deals.clientId }).from(deals).where(eq(deals.id, id)).limit(1);
    return row ? pickClient(row.clientId) : null;
  }
  if (action.includes("SalesOrder")) {
    const [row] = await db.select({ clientId: salesOrders.clientId }).from(salesOrders).where(eq(salesOrders.id, id)).limit(1);
    return row ? pickClient(row.clientId) : null;
  }
  if (action.includes("Document")) {
    const [row] = await db.select({ companyId: documents.companyId, clientId: documents.clientId }).from(documents).where(eq(documents.id, id)).limit(1);
    return row?.companyId ?? (row?.clientId ? pickClient(row.clientId) : null);
  }
  if (action.includes("Project")) return pickProject(id);
  if (action.includes("Task")) {
    const [row] = await db.select({ projectId: projectTasks.projectId }).from(projectTasks).where(eq(projectTasks.id, id)).limit(1);
    return row ? pickProject(row.projectId) : null;
  }
  if (action.includes("Intervention")) return pickIntervention(id);
  if (action.includes("Asset")) {
    const [row] = await db.select({ clientId: maintenanceAssets.clientId }).from(maintenanceAssets).where(eq(maintenanceAssets.id, id)).limit(1);
    return row ? pickClient(row.clientId) : null;
  }
  if (action.includes("Ticket")) {
    const [row] = await db.select({ clientId: serviceTickets.clientId }).from(serviceTickets).where(eq(serviceTickets.id, id)).limit(1);
    return row ? pickClient(row.clientId) : null;
  }
  if (action.includes("Inventory")) {
    const [row] = await db.select({ companyId: inventoryItems.companyId }).from(inventoryItems).where(eq(inventoryItems.id, id)).limit(1);
    return row?.companyId ?? null;
  }
  if (action.includes("Supplier")) {
    const [row] = await db.select({ companyId: suppliers.companyId }).from(suppliers).where(eq(suppliers.id, id)).limit(1);
    return row?.companyId ?? null;
  }
  if (action.includes("PurchaseOrder")) {
    const [row] = await db.select({ companyId: purchaseOrders.companyId, projectId: purchaseOrders.projectId }).from(purchaseOrders).where(eq(purchaseOrders.id, id)).limit(1);
    return row?.companyId ?? (row?.projectId ? pickProject(row.projectId) : null);
  }
  if (action.includes("WorkOrder")) {
    const [row] = await db.select({ projectId: workOrders.projectId }).from(workOrders).where(eq(workOrders.id, id)).limit(1);
    return row?.projectId ? pickProject(row.projectId) : null;
  }
  if (action.includes("Quality")) {
    const [row] = await db.select({ projectId: qualityRecords.projectId }).from(qualityRecords).where(eq(qualityRecords.id, id)).limit(1);
    return row?.projectId ? pickProject(row.projectId) : null;
  }
  if (action.includes("Hse")) {
    const [row] = await db.select({ projectId: hseEvents.projectId }).from(hseEvents).where(eq(hseEvents.id, id)).limit(1);
    return row?.projectId ? pickProject(row.projectId) : null;
  }
  if (action.includes("Expense")) {
    const [row] = await db
      .select({ projectId: expenseEntries.projectId })
      .from(expenseEntries)
      .where(eq(expenseEntries.id, id))
      .limit(1);
    return row?.projectId ? pickProject(row.projectId) : null;
  }
  return null;
}

export async function GET(request: Request) {
  const session = await getErpSession();
  if (!session) return error("Accès refusé", 403);
  const db = getDb();
  const url = new URL(request.url);
  const requestedCompanyId = Number(url.searchParams.get("tenantId")) || null;
  const scope = resolveTenantScope(session, requestedCompanyId);
  if (!scope.valid) return error("Tenant hors de votre périmètre", 403);
  if (scope.mode === "network" && session.isSuperAdmin) {
    const existingAccounts = await db
      .select({ id: ledgerAccounts.id })
      .from(ledgerAccounts)
      .limit(1);
    if (!existingAccounts.length) {
      await db
        .insert(ledgerAccounts)
        .values([
          { code: "401", name: "Fournisseurs", accountType: "liability" },
          { code: "411", name: "Clients", accountType: "asset" },
          { code: "443", name: "TVA facturée", accountType: "liability" },
          { code: "445", name: "TVA récupérable", accountType: "asset" },
          { code: "521", name: "Banque", accountType: "asset" },
          { code: "571", name: "Caisse", accountType: "asset" },
          { code: "601", name: "Achats de marchandises", accountType: "expense" },
          { code: "622", name: "Services extérieurs", accountType: "expense" },
          { code: "701", name: "Ventes de marchandises", accountType: "revenue" },
          {
            code: "706",
            name: "Prestations de services",
            accountType: "revenue",
          },
        ])
        .onConflictDoNothing();
    }
    const existingConnectors = await db
      .select({ id: syncConnectors.id })
      .from(syncConnectors)
      .limit(1);
    if (!existingConnectors.length) {
      await db
        .insert(syncConnectors)
        .values([
          {
            name: "Référentiel clients",
            resourceGroup: "crm",
            description: "Comptes entreprise, contacts et sites clients",
            schedule: "Toutes les 6 heures",
          },
          {
            name: "Opérations terrain",
            resourceGroup: "operations",
            description: "Projets, interventions et équipements maintenus",
            schedule: "Toutes les heures",
          },
          {
            name: "HSE & Qualité",
            resourceGroup: "hse",
            description: "Événements HSE, contrôles et actions correctives",
            schedule: "Toutes les 2 heures",
          },
        ])
        .onConflictDoNothing();
    }
  }
  const [
    companyRows,
    clientRows,
    siteRows,
    dealRows,
    documentRows,
    paymentRows,
    requestRows,
    projectRows,
    taskRows,
    interventionRows,
    assetRows,
    inventoryRows,
    ticketRows,
    hseRows,
    supplierRows,
    saleRows,
    purchaseRows,
    employeeRows,
    leaveRows,
    timeRows,
    qualityRows,
    fleetRows,
    expenseRows,
    workOrderRows,
    accountRows,
    journalRows,
    journalLineRows,
    interventionDocumentRows,
    connectorRows,
    syncRunRows,
    exportJobRows,
    documentLineRows,
    quoteDecisionRows,
  ] = await Promise.all([
    db.select().from(companies).orderBy(companies.name),
    db.select().from(clients).orderBy(desc(clients.id)),
    db.select().from(clientSites).orderBy(desc(clientSites.id)),
    db.select().from(deals).orderBy(desc(deals.id)),
    db.select().from(documents).orderBy(desc(documents.id)),
    db.select().from(payments).orderBy(desc(payments.id)),
    db.select().from(quoteRequests).orderBy(desc(quoteRequests.id)),
    db.select().from(projects).orderBy(desc(projects.id)),
    db.select().from(projectTasks).orderBy(desc(projectTasks.id)),
    db.select().from(interventions).orderBy(desc(interventions.id)),
    db.select().from(maintenanceAssets).orderBy(desc(maintenanceAssets.id)),
    db.select().from(inventoryItems).orderBy(desc(inventoryItems.id)),
    db.select().from(serviceTickets).orderBy(desc(serviceTickets.id)),
    db.select().from(hseEvents).orderBy(desc(hseEvents.id)),
    db.select().from(suppliers).orderBy(desc(suppliers.id)),
    db.select().from(salesOrders).orderBy(desc(salesOrders.id)),
    db.select().from(purchaseOrders).orderBy(desc(purchaseOrders.id)),
    db.select().from(employees).orderBy(desc(employees.id)),
    db.select().from(leaveRequests).orderBy(desc(leaveRequests.id)),
    db.select().from(timeEntries).orderBy(desc(timeEntries.id)),
    db.select().from(qualityRecords).orderBy(desc(qualityRecords.id)),
    db.select().from(fleetVehicles).orderBy(desc(fleetVehicles.id)),
    db.select().from(expenseEntries).orderBy(desc(expenseEntries.id)),
    db.select().from(workOrders).orderBy(desc(workOrders.id)),
    db.select().from(ledgerAccounts).orderBy(ledgerAccounts.code),
    db.select().from(journalEntries).orderBy(desc(journalEntries.id)),
    db.select().from(journalLines).orderBy(desc(journalLines.id)),
    db
      .select()
      .from(interventionDocuments)
      .orderBy(desc(interventionDocuments.id)),
    db.select().from(syncConnectors).orderBy(syncConnectors.name),
    db.select().from(syncRuns).orderBy(desc(syncRuns.id)).limit(100),
    db.select().from(exportJobs).orderBy(desc(exportJobs.id)).limit(100),
    db.select().from(documentLines).orderBy(documentLines.sortOrder),
    db.select().from(quoteDecisions).orderBy(desc(quoteDecisions.id)),
  ]);
  const allowedCompanyIds = new Set(
    session.memberships.map((entry) => entry.companyId),
  );
  const accessibleCompanies = session.isSuperAdmin
    ? companyRows.filter(
        (row) =>
          row.status === "client" || row.id === scope.activeCompanyId,
      )
    : companyRows.filter((row) => allowedCompanyIds.has(row.id));
  const tenantOptions = accessibleCompanies.map((company) => ({
    id: company.id,
    name: company.tradeName || company.name,
    legalName: company.name,
    category: company.category,
    industry: company.industry,
    status: company.status,
  }));
  const store = {
    companies: companyRows,
    clients: clientRows,
    clientSites: siteRows,
    deals: dealRows,
    documents: documentRows,
    payments: paymentRows,
    quoteRequests: requestRows,
    projects: projectRows,
    tasks: taskRows,
    interventions: interventionRows,
    assets: assetRows,
    inventory: inventoryRows,
    tickets: ticketRows,
    hseEvents: hseRows,
    suppliers: supplierRows,
    salesOrders: saleRows,
    purchaseOrders: purchaseRows,
    employees: employeeRows,
    leaveRequests: leaveRows,
    timeEntries: timeRows,
    qualityRecords: qualityRows,
    fleetVehicles: fleetRows,
    expenses: expenseRows,
    workOrders: workOrderRows,
    ledgerAccounts: accountRows,
    journalEntries: journalRows,
    journalLines: journalLineRows,
    interventionDocuments: interventionDocumentRows,
    syncConnectors: connectorRows,
    syncRuns: syncRunRows,
    exportJobs: exportJobRows,
    documentLines: documentLineRows,
    quoteDecisions: quoteDecisionRows,
    access: {
      isSuperAdmin: session.isSuperAdmin,
      memberships: session.memberships,
    },
    scope: {
      mode: scope.mode,
      activeCompanyId: scope.activeCompanyId,
    },
    tenantOptions,
  };
  if (scope.mode === "network" && session.isSuperAdmin)
    return Response.json(store);
  const activeCompanyId = scope.activeCompanyId as number;
  const scopedCompanies = companyRows.filter(
    (row) => row.id === activeCompanyId,
  );
  const scopedClients = clientRows.filter(
    (row) => row.companyId === activeCompanyId,
  );
  const clientIds = new Set(scopedClients.map((row) => row.id));
  const scopedSites = siteRows.filter(
    (row) => row.companyId === activeCompanyId,
  );
  const scopedDeals = dealRows.filter((row) => clientIds.has(row.clientId));
  const scopedDocuments = documentRows.filter((row) =>
    row.companyId === activeCompanyId || clientIds.has(row.clientId),
  );
  const documentIds = new Set(scopedDocuments.map((row) => row.id));
  const scopedProjects = projectRows.filter(
    (row) => row.companyId === activeCompanyId,
  );
  const projectIds = new Set(scopedProjects.map((row) => row.id));
  const scopedInterventions = interventionRows.filter(
    (row) => row.companyId === activeCompanyId,
  );
  const interventionIds = new Set(scopedInterventions.map((row) => row.id));
  const scopedAssets = assetRows.filter(
    (row) =>
      row.companyId === activeCompanyId || clientIds.has(row.clientId),
  );
  const scopedPurchases = purchaseRows.filter(
    (row) =>
      row.companyId === activeCompanyId ||
      Boolean(row.projectId && projectIds.has(row.projectId)),
  );
  const supplierIds = new Set(
    scopedPurchases.map((row) => row.supplierId),
  );
  const membership = session.memberships.find(
    (entry) => entry.companyId === activeCompanyId,
  );
  const has = (permission: string) =>
    session.isSuperAdmin || Boolean(membership?.permissions.includes(permission));
  return Response.json({
    ...store,
    companies: scopedCompanies,
    clients: has("crm.read") ? scopedClients : [],
    clientSites: has("company.organization.read") ? scopedSites : [],
    deals: has("crm.read") ? scopedDeals : [],
    documents: has("sales.read") ? scopedDocuments : [],
    payments: has("finance.read") ? paymentRows.filter((row) => documentIds.has(row.documentId)) : [],
    quoteRequests: [],
    projects: has("projects.read") ? scopedProjects : [],
    tasks: has("projects.read") ? taskRows.filter((row) => projectIds.has(row.projectId)) : [],
    interventions: has("interventions.read") ? scopedInterventions : [],
    assets: has("maintenance.read") ? scopedAssets : [],
    inventory: inventoryRows.filter((row) => row.companyId === activeCompanyId),
    tickets: has("crm.read") ? ticketRows.filter((row) => clientIds.has(row.clientId)) : [],
    hseEvents: has("hse.read") ? hseRows.filter((row) => Boolean(row.projectId && projectIds.has(row.projectId))) : [],
    suppliers: supplierRows.filter(
      (row) =>
        row.companyId === activeCompanyId ||
        (scopedPurchases.length > 0 && supplierIds.has(row.id)),
    ),
    salesOrders: has("sales.read") ? saleRows.filter((row) => clientIds.has(row.clientId)) : [],
    purchaseOrders: scopedPurchases,
    employees: [],
    leaveRequests: [],
    timeEntries: has("interventions.read") ? timeRows.filter((row) =>
      (row.projectId && projectIds.has(row.projectId)) ||
      (row.interventionId && interventionIds.has(row.interventionId)),
    ) : [],
    qualityRecords: has("hse.read") ? qualityRows.filter((row) => Boolean(row.projectId && projectIds.has(row.projectId))) : [],
    fleetVehicles: [],
    expenses: has("finance.read") ? expenseRows.filter((row) => row.projectId && projectIds.has(row.projectId)) : [],
    workOrders: has("projects.read") ? workOrderRows.filter((row) => row.projectId && projectIds.has(row.projectId)) : [],
    ledgerAccounts: [],
    journalEntries: [],
    journalLines: [],
    interventionDocuments: interventionDocumentRows.filter((row) => interventionIds.has(row.interventionId) && documentIds.has(row.documentId)),
    syncConnectors: [],
    syncRuns: [],
    exportJobs: [],
    documentLines: documentLineRows.filter((row) => documentIds.has(row.documentId)),
    quoteDecisions: quoteDecisionRows.filter((row) => documentIds.has(row.documentId)),
  });
}

export async function POST(request: Request) {
  const session = await getErpSession();
  const user = session?.user;
  if (!session || !user) return error("Accès refusé", 403);
  const payload = (await request.json()) as Record<string, unknown>;
  const action = clean(payload.action, 80);
  const db = getDb();
  const offlineId = clean(request.headers.get("X-EEG-Offline-Id"), 100);
  const scope = resolveTenantScope(
    session,
    Number(payload.tenantScopeId) || null,
  );
  if (!scope.valid) return error("Tenant hors de votre périmètre", 403);
  if (offlineId) {
    const [receipt] = await db
      .select()
      .from(offlineOperationReceipts)
      .where(eq(offlineOperationReceipts.offlineId, offlineId))
      .limit(1);
    const sameUser = receipt?.userEmail === user.email.toLowerCase();
    const sameAction = receipt?.action === action;
    const sameScope = session.isSuperAdmin ||
      (receipt?.companyId != null && session.memberships.some(
        (membership) => membership.companyId === receipt.companyId,
      ));
    if (receipt && sameUser && sameAction && sameScope) {
      return new Response(receipt.responseJson, {
        status: receipt.responseStatus,
        headers: {
          "Content-Type": "application/json",
          "X-EEG-Offline-Replayed": "true",
        },
      });
    }
  }
  const requestedCompanyId = await mutationCompanyId(db, action, payload);
  if (scope.mode === "tenant") {
    if (!requestedCompanyId)
      return error(
        "Cette donnée n’est pas rattachable au tenant actif. Revenez au hub EEG pour les fonctions globales.",
        403,
      );
    if (requestedCompanyId !== scope.activeCompanyId)
      return error("Cette opération appartient à un autre tenant", 403);
  }

  if (!session.isSuperAdmin) {
    const membership = session.memberships.find(
      (entry) => entry.companyId === scope.activeCompanyId,
    );
    const granted = new Set(membership?.permissions || []);
    const required = action.startsWith("createClient") || action.includes("Deal")
      ? "crm.write"
      : action.includes("Document") || action.includes("SalesOrder")
        ? "sales.write"
        : action.includes("Project") || action.includes("Task") || action.includes("WorkOrder")
          ? "projects.write"
          : action.includes("Intervention")
            ? action.includes("Report") ? "interventions.execute" : "interventions.write"
            : action.includes("Asset")
              ? "maintenance.write"
              : action.includes("Inventory") || action.includes("Supplier") || action.includes("PurchaseOrder")
                ? "maintenance.write"
              : action.includes("Quality") || action.includes("Hse")
                ? "hse.write"
                : action.includes("Journal") || action.includes("Expense") || action.includes("Payment")
                  ? "finance.write"
                  : "platform.admin";
    if (!granted.has(required)) return error("Cette action n’est pas autorisée par votre rôle", 403);
    if (!requestedCompanyId)
      return error("Cette opération globale est réservée aux administrateurs EEG", 403);
    if (!session.memberships.some((entry) => entry.companyId === requestedCompanyId))
      return error("Entreprise hors de votre périmètre", 403);
  }

  const respond = async (body: unknown, init?: ResponseInit) => {
    const response = Response.json(body, init);
    if (offlineId && response.ok) {
      await db.insert(offlineOperationReceipts).values({
        offlineId,
        companyId: requestedCompanyId || scope.activeCompanyId,
        userEmail: user.email.toLowerCase(),
        action,
        responseJson: JSON.stringify(body),
        responseStatus: response.status,
      }).onConflictDoNothing();
    }
    return response;
  };

  if (action === "toggleSyncConnector") {
    const id = Number(payload.id);
    const [connector] = await db
      .select()
      .from(syncConnectors)
      .where(eq(syncConnectors.id, id))
      .limit(1);
    if (!connector) return error("Connecteur introuvable", 404);
    await db
      .update(syncConnectors)
      .set({
        enabled: !connector.enabled,
        status: connector.enabled ? "paused" : "ready",
      })
      .where(eq(syncConnectors.id, id));
    return respond({ ok: true });
  }
  if (action === "runSyncConnector") {
    const id = Number(payload.id);
    const [connector] = await db
      .select()
      .from(syncConnectors)
      .where(eq(syncConnectors.id, id))
      .limit(1);
    if (!connector) return error("Connecteur introuvable", 404);
    if (!connector.enabled)
      return error("Activez le connecteur avant de le synchroniser");
    const startedAt = new Date().toISOString();
    const mode = connector.incremental ? "incremental" : "complete";
    const [run] = await db
      .insert(syncRuns)
      .values({
        connectorId: connector.id,
        mode,
        startedAt,
        triggeredBy: user.email.toLowerCase(),
      })
      .returning();
    await db
      .update(syncConnectors)
      .set({ status: "running", lastStartedAt: startedAt, lastError: "" })
      .where(eq(syncConnectors.id, connector.id));
    try {
      const previous = connector.incremental
        ? parseCursor(connector.lastCursor)
        : {};
      const result = await collectSyncRows(
        db,
        connector.resourceGroup,
        previous,
      );
      const completedAt = new Date().toISOString();
      await db
        .update(syncRuns)
        .set({
          status: "completed",
          completedAt,
          recordsRead: result.count,
          recordsWritten: result.count,
          cursor: JSON.stringify(result.cursor),
          message: result.message,
        })
        .where(eq(syncRuns.id, run.id));
      await db
        .update(syncConnectors)
        .set({
          status: "healthy",
          lastCursor: JSON.stringify(result.cursor),
          lastCompletedAt: completedAt,
          recordsProcessed: connector.recordsProcessed + result.count,
        })
        .where(eq(syncConnectors.id, connector.id));
      return respond({
        ok: true,
        records: result.count,
        cursor: result.cursor,
      });
    } catch (cause) {
      const completedAt = new Date().toISOString();
      const message =
        cause instanceof Error
          ? cause.message.slice(0, 500)
          : "Échec de synchronisation";
      await db
        .update(syncRuns)
        .set({ status: "failed", completedAt, message })
        .where(eq(syncRuns.id, run.id));
      await db
        .update(syncConnectors)
        .set({ status: "error", lastError: message })
        .where(eq(syncConnectors.id, connector.id));
      return error(message, 500);
    }
  }

  if (action === "createLedgerAccount") {
    const code = clean(payload.code, 20);
    const name = clean(payload.name, 160);
    if (!code || !name) return error("Code et intitulé du compte obligatoires");
    const [row] = await db
      .insert(ledgerAccounts)
      .values({
        code,
        name,
        accountType: allowed(
          payload.accountType,
          ["asset", "liability", "equity", "revenue", "expense"],
          "asset",
        ),
      })
      .returning();
    return respond({ row }, { status: 201 });
  }
  if (action === "createJournalEntry") {
    const entryDate = clean(payload.entryDate, 20);
    const label = clean(payload.label, 220);
    const debitAccountId = Number(payload.debitAccountId);
    const creditAccountId = Number(payload.creditAccountId);
    const amountXof = integer(payload.amountXof);
    if (
      !entryDate ||
      !label ||
      !debitAccountId ||
      !creditAccountId ||
      debitAccountId === creditAccountId ||
      !amountXof
    )
      return error(
        "Écriture incomplète : deux comptes distincts et un montant positif sont requis",
      );
    const [entry] = await db
      .insert(journalEntries)
      .values({
        number: ref("ECR"),
        entryDate,
        label,
        reference: clean(payload.reference, 100),
        createdBy: user.email.toLowerCase(),
      })
      .returning();
    const common = {
      entryId: entry.id,
      projectId: Number(payload.projectId) || null,
      clientId: Number(payload.clientId) || null,
      supplierId: Number(payload.supplierId) || null,
      memo: clean(payload.memo, 300),
    };
    await db.insert(journalLines).values([
      {
        ...common,
        accountId: debitAccountId,
        debitXof: amountXof,
        creditXof: 0,
      },
      {
        ...common,
        accountId: creditAccountId,
        debitXof: 0,
        creditXof: amountXof,
      },
    ]);
    return respond({ row: entry }, { status: 201 });
  }
  if (action === "postJournalEntry") {
    const entryId = Number(payload.id);
    const lines = await db
      .select()
      .from(journalLines)
      .where(eq(journalLines.entryId, entryId));
    const debit = lines.reduce((sum, line) => sum + line.debitXof, 0);
    const credit = lines.reduce((sum, line) => sum + line.creditXof, 0);
    if (!lines.length || debit <= 0 || debit !== credit)
      return error("L’écriture n’est pas équilibrée");
    await db
      .update(journalEntries)
      .set({ status: "posted" })
      .where(eq(journalEntries.id, entryId));
    return respond({ ok: true });
  }

  if (action === "createCompany") {
    const name = clean(payload.name, 180);
    if (!name) return error("La raison sociale est obligatoire");
    const [row] = await db
      .insert(companies)
      .values({
        name,
        tier: clean(payload.tier, 30),
        category: clean(payload.category, 100),
        industry: clean(payload.industry, 120),
        website: clean(payload.website, 250),
        address: clean(payload.address, 400),
        country: clean(payload.country, 80) || "Sénégal",
        priority: allowed(
          payload.priority,
          ["normal", "medium", "high", "critical"],
          "normal",
        ),
        status: allowed(
          payload.status,
          ["prospect", "client", "inactive"],
          "prospect",
        ),
        recommendedOffer: clean(payload.recommendedOffer, 800),
        notes: clean(payload.notes, 2000),
      })
      .returning();
    return respond({ row }, { status: 201 });
  }
  if (action === "updateCompanyStatus") {
    await db
      .update(companies)
      .set({
        status: allowed(
          payload.status,
          ["prospect", "client", "inactive"],
          "prospect",
        ),
      })
      .where(eq(companies.id, Number(payload.id)));
    return respond({ ok: true });
  }
  if (action === "createClient") {
    const name = clean(payload.name, 140);
    if (!name) return error("Le nom est obligatoire");
    const companyId = Number(payload.companyId) || null;
    const [company] = companyId
      ? await db
          .select()
          .from(companies)
          .where(eq(companies.id, companyId))
          .limit(1)
      : [];
    if (companyId && !company)
      return error("Compte entreprise introuvable", 404);
    const [row] = await db
      .insert(clients)
      .values({
        companyId,
        name,
        company: company?.name || clean(payload.company, 180),
        jobTitle: clean(payload.jobTitle, 140),
        email: clean(payload.email, 180),
        secondaryEmail: clean(payload.secondaryEmail, 180),
        phone: clean(payload.phone, 50),
        status: allowed(
          payload.status,
          ["prospect", "client", "inactive"],
          company?.status === "client" ? "client" : "prospect",
        ),
      })
      .returning();
    return respond({ row }, { status: 201 });
  }
  if (action === "createClientSite") {
    const companyId = Number(payload.companyId);
    const name = clean(payload.name, 180);
    if (!companyId || !name)
      return error("Compte entreprise et nom du site obligatoires");
    const [company] = await db
      .select()
      .from(companies)
      .where(eq(companies.id, companyId))
      .limit(1);
    if (!company) return error("Compte entreprise introuvable", 404);
    const primaryContactId = Number(payload.primaryContactId) || null;
    const [primaryContact] = primaryContactId
      ? await db
          .select()
          .from(clients)
          .where(eq(clients.id, primaryContactId))
          .limit(1)
      : [];
    if (primaryContact && primaryContact.companyId !== companyId)
      return error(
        "Le contact principal ne correspond pas au compte entreprise",
      );
    const [row] = await db
      .insert(clientSites)
      .values({
        companyId,
        primaryContactId,
        name,
        address: clean(payload.address, 400),
        city: clean(payload.city, 100),
        country: clean(payload.country, 80) || company.country || "Sénégal",
        status: allowed(payload.status, ["active", "inactive"], "active"),
      })
      .returning();
    return respond({ row }, { status: 201 });
  }
  if (action === "createDeal") {
    const clientId = Number(payload.clientId);
    const title = clean(payload.title, 220);
    if (!clientId || !title) return error("Client et opportunité obligatoires");
    const [row] = await db
      .insert(deals)
      .values({
        clientId,
        title,
        valueXof: integer(payload.valueXof),
        nextAction: clean(payload.nextAction, 300),
      })
      .returning();
    return respond({ row }, { status: 201 });
  }
  if (action === "updateDealStage") {
    await db
      .update(deals)
      .set({
        stage: allowed(
          payload.status,
          ["qualification", "proposal", "negotiation", "won", "lost"],
          "qualification",
        ),
      })
      .where(eq(deals.id, Number(payload.id)));
    return respond({ ok: true });
  }
  if (action === "updateDealQuoteRequestStatus") {
    await db
      .update(quoteRequests)
      .set({
        status: allowed(
          payload.status,
          ["new", "qualified", "quoted", "closed"],
          "qualified",
        ),
      })
      .where(eq(quoteRequests.id, Number(payload.id)));
    return respond({ ok: true });
  }
  if (action === "createSalesOrder") {
    const clientId = Number(payload.clientId);
    const title = clean(payload.title, 220);
    if (!clientId || !title) return error("Client et objet obligatoires");
    const [row] = await db
      .insert(salesOrders)
      .values({
        clientId,
        dealId: Number(payload.dealId) || null,
        number: ref("CMD"),
        title,
        totalXof: integer(payload.totalXof),
        deliveryDate: clean(payload.deliveryDate, 20),
      })
      .returning();
    return respond({ row }, { status: 201 });
  }
  if (action === "updateSalesOrderStatus") {
    await db
      .update(salesOrders)
      .set({
        status: allowed(
          payload.status,
          ["draft", "confirmed", "in_progress", "delivered", "cancelled"],
          "draft",
        ),
      })
      .where(eq(salesOrders.id, Number(payload.id)));
    return respond({ ok: true });
  }
  if (action === "createSupplier") {
    const name = clean(payload.name, 180);
    if (!name) return error("Le fournisseur est obligatoire");
    const [row] = await db
      .insert(suppliers)
      .values({
        companyId: Number(payload.companyId) || null,
        name,
        contactName: clean(payload.contactName, 140),
        email: clean(payload.email, 180),
        phone: clean(payload.phone, 50),
        taxId: clean(payload.taxId, 80),
        supplierType: allowed(
          payload.supplierType,
          ["supplier", "service_provider", "both"],
          "supplier",
        ),
        category: clean(payload.category, 140),
        scope: clean(payload.scope, 800),
      })
      .returning();
    return respond({ row }, { status: 201 });
  }
  if (action === "createPurchaseOrder") {
    const supplierId = Number(payload.supplierId);
    const title = clean(payload.title, 220);
    if (!supplierId || !title)
      return error("Fournisseur et objet obligatoires");
    const [supplier] = await db
      .select({ companyId: suppliers.companyId })
      .from(suppliers)
      .where(eq(suppliers.id, supplierId))
      .limit(1);
    if (!supplier) return error("Fournisseur introuvable", 404);
    if (requestedCompanyId && supplier.companyId !== requestedCompanyId)
      return error("Ce fournisseur appartient à un autre tenant", 403);
    const procurementConsultationId =
      Number(payload.procurementConsultationId) || null;
    if (procurementConsultationId) {
      const [consultation] = await db
        .select({ companyId: procurementConsultations.companyId })
        .from(procurementConsultations)
        .where(eq(procurementConsultations.id, procurementConsultationId))
        .limit(1);
      if (!consultation || consultation.companyId !== requestedCompanyId) {
        return error("Cette consultation appartient à un autre tenant", 403);
      }
    }
    const [row] = await db
      .insert(purchaseOrders)
      .values({
        companyId: requestedCompanyId,
        supplierId,
        projectId: Number(payload.projectId) || null,
        procurementConsultationId,
        number: ref("ACH"),
        title,
        orderType: allowed(
          payload.orderType,
          ["product", "service", "mixed"],
          "product",
        ),
        specifications: clean(payload.specifications, 3000),
        acceptanceCriteria: clean(payload.acceptanceCriteria, 2000),
        totalXof: integer(payload.totalXof),
        expectedDate: clean(payload.expectedDate, 20),
      })
      .returning();
    return respond({ row }, { status: 201 });
  }
  if (action === "updatePurchaseOrderStatus") {
    await db
      .update(purchaseOrders)
      .set({
        status: allowed(
          payload.status,
          ["draft", "approved", "ordered", "received", "cancelled"],
          "draft",
        ),
      })
      .where(eq(purchaseOrders.id, Number(payload.id)));
    return respond({ ok: true });
  }
  if (action === "createProject") {
    const clientId = Number(payload.clientId);
    const name = clean(payload.name, 220);
    if (!clientId || !name) return error("Client et projet obligatoires");
    const [client] = await db
      .select()
      .from(clients)
      .where(eq(clients.id, clientId))
      .limit(1);
    if (!client) return error("Contact client introuvable", 404);
    const [row] = await db
      .insert(projects)
      .values({
        companyId: client.companyId,
        clientId,
        name,
        manager: clean(payload.manager, 140),
        budgetXof: integer(payload.budgetXof),
        deadline: clean(payload.deadline, 20),
      })
      .returning();
    return respond({ row }, { status: 201 });
  }
  if (action === "updateProjectProgress") {
    const progress = bounded(payload.progress);
    await db
      .update(projects)
      .set({
        progress,
        status:
          progress >= 100 ? "completed" : progress > 0 ? "active" : "planned",
      })
      .where(eq(projects.id, Number(payload.id)));
    return respond({ ok: true });
  }
  if (action === "createTask") {
    const projectId = Number(payload.projectId);
    const title = clean(payload.title, 220);
    if (!projectId || !title) return error("Projet et tâche obligatoires");
    const [row] = await db
      .insert(projectTasks)
      .values({
        projectId,
        title,
        assignee: clean(payload.assignee, 140),
        plannedHours: integer(payload.plannedHours),
        dueDate: clean(payload.dueDate, 20),
      })
      .returning();
    return respond({ row }, { status: 201 });
  }
  if (action === "updateTaskStatus") {
    const taskId = Number(payload.id);
    await db
      .update(projectTasks)
      .set({
        status: allowed(
          payload.status,
          ["todo", "in_progress", "blocked", "done"],
          "todo",
        ),
      })
      .where(eq(projectTasks.id, taskId));
    const [task] = await db
      .select({ projectId: projectTasks.projectId })
      .from(projectTasks)
      .where(eq(projectTasks.id, taskId))
      .limit(1);
    if (task) {
      const tasks = await db
        .select({ status: projectTasks.status })
        .from(projectTasks)
        .where(eq(projectTasks.projectId, task.projectId));
      const completed = tasks.filter((row) => row.status === "done").length;
      const progress = tasks.length
        ? Math.round((completed / tasks.length) * 100)
        : 0;
      const started = tasks.some((row) => row.status !== "todo");
      await db
        .update(projects)
        .set({
          progress,
          status:
            progress >= 100 ? "completed" : started ? "active" : "planned",
        })
        .where(eq(projects.id, task.projectId));
    }
    return respond({ ok: true });
  }
  if (action === "createIntervention") {
    const clientId = Number(payload.clientId);
    const title = clean(payload.title, 220);
    if (!clientId || !title)
      return error("Client et intervention obligatoires");
    const [client] = await db
      .select()
      .from(clients)
      .where(eq(clients.id, clientId))
      .limit(1);
    if (!client) return error("Contact client introuvable", 404);
    const siteId = Number(payload.siteId) || null;
    const [selectedSite] = siteId
      ? await db
          .select()
          .from(clientSites)
          .where(eq(clientSites.id, siteId))
          .limit(1)
      : [];
    if (selectedSite && selectedSite.companyId !== client.companyId)
      return error("Le site ne correspond pas au compte du client");
    const siteLabel = selectedSite
      ? [selectedSite.name, selectedSite.address, selectedSite.city]
          .filter(Boolean)
          .join(" · ")
      : clean(payload.site, 220);
    const [row] = await db
      .insert(interventions)
      .values({
        companyId: client.companyId,
        clientId,
        siteId,
        projectId: Number(payload.projectId) || null,
        title,
        interventionType: clean(payload.interventionType, 40) || "corrective",
        priority: clean(payload.priority, 20) || "normal",
        technician: clean(payload.technician, 140),
        scheduledAt: clean(payload.scheduledAt, 40),
        site: siteLabel,
      })
      .returning();
    return respond({ row }, { status: 201 });
  }
  if (action === "updateInterventionStatus") {
    const id = Number(payload.id);
    const status = allowed(
      payload.status,
      ["planned", "assigned", "on_site", "completed", "cancelled"],
      "planned",
    );
    await db
      .update(interventions)
      .set({ status })
      .where(eq(interventions.id, id));
    const maintenanceStatus =
      status === "completed"
        ? "completed"
        : status === "cancelled"
          ? "cancelled"
          : status === "on_site"
            ? "in_progress"
            : status === "assigned"
              ? "acknowledged"
              : "planned";
    const timestamp = new Date().toISOString();
    await db
      .update(maintenanceWorkOrders)
      .set({
        status: maintenanceStatus,
        acknowledgedAt: status === "assigned" ? timestamp : undefined,
        startedAt: status === "on_site" ? timestamp : undefined,
        restoredAt: status === "completed" ? timestamp : undefined,
        completedAt: status === "completed" ? timestamp : undefined,
      })
      .where(eq(maintenanceWorkOrders.interventionId, id));
    return respond({ ok: true });
  }
  if (action === "scheduleIntervention") {
    const id = Number(payload.id);
    const scheduledAt = clean(payload.scheduledAt, 40);
    const technician = clean(payload.technician, 140);
    if (!id || !scheduledAt || !technician)
      return error("Date, heure et technicien sont obligatoires");
    const [current] = await db
      .select()
      .from(interventions)
      .where(eq(interventions.id, id))
      .limit(1);
    if (!current) return error("Intervention introuvable", 404);
    await db
      .update(interventions)
      .set({
        scheduledAt,
        technician,
        status: current.status === "completed" ? "completed" : "assigned",
      })
      .where(eq(interventions.id, id));
    await db
      .update(maintenanceWorkOrders)
      .set({
        status: "planned",
        assignedTo: technician,
        dueDate: scheduledAt.slice(0, 10),
      })
      .where(eq(maintenanceWorkOrders.interventionId, id));
    await db
      .insert(auditEvents)
      .values({
        entityType: "intervention",
        entityId: id,
        action: "scheduled",
        actor: user.email.toLowerCase(),
        metadataJson: JSON.stringify({ scheduledAt, technician }),
      });
    return respond({ ok: true });
  }
  if (action === "completeInterventionReport") {
    const id = Number(payload.id);
    const report = clean(payload.report, 5000);
    if (!id || !report) return error("Le compte rendu est obligatoire");
    const [current] = await db
      .select()
      .from(interventions)
      .where(eq(interventions.id, id))
      .limit(1);
    if (!current) return error("Intervention introuvable", 404);
    if (current.interventionType === "vgp") {
      const controls = await db
        .select()
        .from(inspectionRuns)
        .where(eq(inspectionRuns.interventionId, id));
      if (!controls.some((control) => control.status === "completed"))
        return error("Clôturez d’abord la checklist VGP de l’équipement");
    }
    await db
      .update(interventions)
      .set({ report, status: "completed" })
      .where(eq(interventions.id, id));
    const completedAt = new Date().toISOString();
    await db
      .update(maintenanceWorkOrders)
      .set({
        status: "completed",
        resolution: report,
        restoredAt: completedAt,
        completedAt,
      })
      .where(eq(maintenanceWorkOrders.interventionId, id));
    await db
      .insert(auditEvents)
      .values({
        entityType: "intervention",
        entityId: id,
        action: "report_completed",
        actor: user.email.toLowerCase(),
        metadataJson: JSON.stringify({ length: report.length }),
      });
    return respond({ ok: true });
  }
  if (action === "createAsset") {
    const clientId = Number(payload.clientId);
    const siteId = Number(payload.siteId) || null;
    const name = clean(payload.name, 220);
    if (!clientId || !name) return error("Client et équipement obligatoires");
    const [client] = await db
      .select({ companyId: clients.companyId })
      .from(clients)
      .where(eq(clients.id, clientId))
      .limit(1);
    if (!client?.companyId) return error("Le client doit être rattaché à une entreprise");
    if (siteId) {
      const [site] = await db
        .select({ companyId: clientSites.companyId })
        .from(clientSites)
        .where(eq(clientSites.id, siteId))
        .limit(1);
      if (!site || site.companyId !== client.companyId)
        return error("Le site ne correspond pas à l’entreprise du client");
    }
    const maintenancePlan = clean(payload.maintenancePlan, 60) || "preventive";
    const regulatoryRequired = boolean(payload.regulatoryRequired, maintenancePlan === "regulatory");
    const autoReschedule = boolean(payload.autoReschedule, true);
    const requestedDueDate = clean(payload.nextMaintenance, 20);
    const [row] = await db
      .insert(maintenanceAssets)
      .values({
        clientId,
        companyId: client.companyId,
        siteId,
        uniqueCode:
          clean(payload.uniqueCode, 80) ||
          `AST-${new Date().getFullYear()}-${String(Date.now()).slice(-7)}`,
        name,
        assetType: clean(payload.assetType, 80) || "equipment",
        manufacturer: clean(payload.manufacturer, 100),
        model: clean(payload.model, 100),
        serialNumber: clean(payload.serialNumber, 100),
        location: clean(payload.location, 200),
        description: clean(payload.description, 3000),
        supplierName: clean(payload.supplierName, 160),
        acquisitionDate: clean(payload.acquisitionDate, 20),
        commissioningDate: clean(payload.commissioningDate, 20),
        maintenancePlan: regulatoryRequired ? "regulatory" : maintenancePlan,
        controlFamily: clean(payload.controlFamily, 80) || "vgp_lifting",
        controlFrequencyMonths: Math.min(
          60,
          Math.max(1, integer(payload.controlFrequencyMonths) || 12),
        ),
        regulatoryRequired,
        autoReschedule,
        reminderDaysBefore: Math.min(180, Math.max(1, integer(payload.reminderDaysBefore) || 30)),
        nextMaintenance: requestedDueDate,
        nextControlAt: requestedDueDate,
        qrToken: crypto.randomUUID().replaceAll("-", ""),
      })
      .returning();
    await initializeRegulatoryAsset(db, row, user.email, requestedDueDate);
    await db
      .insert(auditEvents)
      .values({
        entityType: "asset",
        entityId: row.id,
        action: "created",
        actor: user.email.toLowerCase(),
        metadataJson: JSON.stringify({ controlFamily: row.controlFamily }),
      });
    return respond({ row }, { status: 201 });
  }
  if (action === "createInventoryItem") {
    const name = clean(payload.name, 220);
    if (!name) return error("Désignation obligatoire");
    const [row] = await db
      .insert(inventoryItems)
      .values({
        companyId: Number(payload.companyId) || null,
        sku: clean(payload.sku, 80) || ref("EEG"),
        name,
        category: clean(payload.category, 100) || "Consommable",
        quantity: integer(payload.quantity),
        minimumStock: integer(payload.minimumStock),
        unit: clean(payload.unit, 30) || "unité",
        location: clean(payload.location, 160),
      })
      .returning();
    return respond({ row }, { status: 201 });
  }
  if (action === "updateInventoryQuantity") {
    const quantity = integer(payload.quantity);
    const id = Number(payload.id);
    const [previous] = await db
      .select()
      .from(inventoryItems)
      .where(eq(inventoryItems.id, id))
      .limit(1);
    if (!previous) return error("Article de stock introuvable", 404);
    const difference = quantity - previous.quantity;
    const movementCompanyId = previous.companyId || requestedCompanyId;
    if (difference !== 0 && !movementCompanyId)
      return error(
        "Sélectionnez une entreprise avant d'ajuster ce stock afin de conserver sa traçabilité",
      );
    await db
      .update(inventoryItems)
      .set({ quantity })
      .where(eq(inventoryItems.id, id));
    if (difference !== 0)
      await db.insert(inventoryMovements).values({
        companyId: movementCompanyId!,
        inventoryItemId: previous.id,
        movementType: difference > 0 ? "in" : "out",
        quantity: Math.abs(difference),
        unitCostXof: previous.unitCostXof,
        reference: `AJUST-${previous.sku}`,
        note: "Ajustement manuel depuis le module Stock",
        occurredAt: new Date().toISOString(),
        actor: user.email.toLowerCase(),
      });
    const [item] = await db
      .select()
      .from(inventoryItems)
      .where(eq(inventoryItems.id, id))
      .limit(1);
    if (item && quantity <= item.minimumStock)
      await db
        .insert(notifications)
        .values({
          companyId: requestedCompanyId,
          userEmail: user.email.toLowerCase(),
          title: "Seuil de stock atteint",
          message: `${item.name} : ${quantity} ${item.unit} disponibles`,
          type: "warning",
          entityType: "inventory",
          entityId: item.id,
        });
    return respond({ ok: true });
  }
  if (action === "createDocument") {
    const clientId = Number(payload.clientId);
    const title = clean(payload.title, 220);
    const kind = payload.kind === "invoice" ? "invoice" : "quote";
    if (!clientId || !title) return error("Client et objet obligatoires");
    const [client] = await db
      .select()
      .from(clients)
      .where(eq(clients.id, clientId))
      .limit(1);
    if (!client) return error("Contact client introuvable", 404);
    const totalXof = integer(payload.totalXof);
    const [row] = await db
      .insert(documents)
      .values({
        companyId: client.companyId,
        clientId,
        dealId: Number(payload.dealId) || null,
        kind,
        number: ref(kind === "invoice" ? "FAC" : "DEV"),
        title,
        subtotalXof: totalXof,
        totalXof,
        depositPercent: bounded(payload.depositPercent),
        dueDate: clean(payload.dueDate, 20),
        notes: clean(payload.notes, 2000),
        paymentToken: crypto.randomUUID().replaceAll("-", ""),
      })
      .returning();
    return respond({ row }, { status: 201 });
  }
  if (action === "createDetailedDocument") {
    const clientId = Number(payload.clientId);
    const title = clean(payload.title, 220);
    const kind = payload.kind === "invoice" ? "invoice" : "quote";
    if (!clientId || !title) return error("Client et objet obligatoires");
    const [client] = await db
      .select()
      .from(clients)
      .where(eq(clients.id, clientId))
      .limit(1);
    if (!client) return error("Contact client introuvable", 404);
    const sourceLines = Array.isArray(payload.lines) ? payload.lines : [];
    const lines = sourceLines
      .map((entry, index) => {
        const line =
          entry && typeof entry === "object"
            ? (entry as Record<string, unknown>)
            : {};
        const description = clean(line.description, 300);
        const quantity = Math.max(1, integer(line.quantity));
        const unitPriceXof = integer(line.unitPriceXof);
        const vatRate = Math.min(100, integer(line.vatRate));
        return {
          description,
          quantity,
          unit: clean(line.unit, 30) || "u",
          unitPriceXof,
          vatRate,
          lineTotalXof: quantity * unitPriceXof,
          sortOrder: index,
        };
      })
      .filter((line) => line.description && line.unitPriceXof > 0);
    if (!lines.length)
      return error("Ajoutez au moins une ligne chiffrée au document");
    const subtotalXof = lines.reduce((sum, line) => sum + line.lineTotalXof, 0);
    const vatXof = lines.reduce(
      (sum, line) => sum + Math.round((line.lineTotalXof * line.vatRate) / 100),
      0,
    );
    const [row] = await db
      .insert(documents)
      .values({
        companyId: client.companyId,
        clientId,
        dealId: Number(payload.dealId) || null,
        kind,
        number: ref(kind === "invoice" ? "FAC" : "DEV"),
        title,
        status: kind === "quote" ? "sent" : "draft",
        subtotalXof,
        vatXof,
        totalXof: subtotalXof + vatXof,
        depositPercent: bounded(payload.depositPercent),
        dueDate: clean(payload.dueDate, 20),
        notes: clean(payload.notes, 2000),
        paymentToken: crypto.randomUUID().replaceAll("-", ""),
      })
      .returning();
    await db
      .insert(documentLines)
      .values(lines.map((line) => ({ ...line, documentId: row.id })));
    if (row.dealId) {
      await db
        .update(deals)
        .set({
          stage: "proposal",
          nextAction: `Suivre le devis ${row.number}`,
        })
        .where(eq(deals.id, row.dealId));
      const requestMatch = /demande web #(\d+)/i.exec(
        (await db
          .select({ title: deals.title })
          .from(deals)
          .where(eq(deals.id, row.dealId))
          .limit(1))[0]?.title || "",
      );
      if (requestMatch)
        await db
          .update(quoteRequests)
          .set({ status: "quoted" })
          .where(eq(quoteRequests.id, Number(requestMatch[1])));
    }
    await db
      .insert(auditEvents)
      .values({
        entityType: "document",
        entityId: row.id,
        action: "created_detailed",
        actor: user.email.toLowerCase(),
        metadataJson: JSON.stringify({
          kind,
          lineCount: lines.length,
          totalXof: row.totalXof,
        }),
      });
    return respond({ row }, { status: 201 });
  }
  if (action === "convertDocumentToInvoice") {
    const documentId = Number(payload.documentId);
    const [quote] = await db
      .select()
      .from(documents)
      .where(eq(documents.id, documentId))
      .limit(1);
    if (!quote || quote.kind !== "quote")
      return error("Devis introuvable", 404);
    if (quote.status !== "accepted")
      return error("Le devis doit être accepté avant facturation");
    const [existing] = await db
      .select()
      .from(documents)
      .where(eq(documents.sourceDocumentId, quote.id))
      .limit(1);
    if (existing) return respond({ row: existing, reused: true });
    const lines = await db
      .select()
      .from(documentLines)
      .where(eq(documentLines.documentId, quote.id))
      .orderBy(documentLines.sortOrder);
    const [invoice] = await db
      .insert(documents)
      .values({
        sourceDocumentId: quote.id,
        companyId: quote.companyId,
        clientId: quote.clientId,
        dealId: quote.dealId,
        kind: "invoice",
        number: ref("FAC"),
        title: quote.title,
        status: "draft",
        subtotalXof: quote.subtotalXof,
        vatXof: quote.vatXof,
        totalXof: quote.totalXof,
        depositPercent: quote.depositPercent,
        dueDate: clean(payload.dueDate, 20) || quote.dueDate,
        notes: [quote.notes, `Facture générée depuis le devis ${quote.number}.`]
          .filter(Boolean)
          .join("\n\n"),
        paymentToken: crypto.randomUUID().replaceAll("-", ""),
      })
      .returning();
    if (lines.length) {
      await db.insert(documentLines).values(
        lines.map((line) => ({
          documentId: invoice.id,
          description: line.description,
          quantity: line.quantity,
          unit: line.unit,
          unitPriceXof: line.unitPriceXof,
          vatRate: line.vatRate,
          lineTotalXof: line.lineTotalXof,
          sortOrder: line.sortOrder,
        })),
      );
    }
    await db.insert(auditEvents).values({
      entityType: "document",
      entityId: invoice.id,
      action: "invoice_created_from_quote",
      actor: user.email.toLowerCase(),
      metadataJson: JSON.stringify({
        sourceDocumentId: quote.id,
        sourceNumber: quote.number,
        lineCount: lines.length,
      }),
    });
    return respond({ row: invoice }, { status: 201 });
  }
  if (action === "createDocumentFromIntervention") {
    const interventionId = Number(payload.interventionId);
    const [intervention] = await db
      .select()
      .from(interventions)
      .where(eq(interventions.id, interventionId))
      .limit(1);
    if (!intervention) return error("Intervention introuvable", 404);
    const kind = payload.kind === "invoice" ? "invoice" : "quote";
    const title =
      clean(payload.title, 220) ||
      `${kind === "invoice" ? "Facturation" : "Devis"} · ${intervention.title}`;
    const [row] = await db
      .insert(documents)
      .values({
        companyId: intervention.companyId,
        clientId: intervention.clientId,
        kind,
        number: ref(kind === "invoice" ? "FAC" : "DEV"),
        title,
        subtotalXof: integer(payload.totalXof),
        totalXof: integer(payload.totalXof),
        depositPercent: bounded(payload.depositPercent),
        dueDate: clean(payload.dueDate, 20),
        notes:
          clean(payload.notes, 2000) ||
          `Document créé depuis l’intervention #${intervention.id}.`,
        paymentToken: crypto.randomUUID().replaceAll("-", ""),
      })
      .returning();
    await db
      .insert(interventionDocuments)
      .values({ interventionId, documentId: row.id });
    return respond({ row }, { status: 201 });
  }
  if (action === "updateDocumentStatus") {
    await db
      .update(documents)
      .set({
        status: allowed(
          payload.status,
          ["draft", "sent", "accepted", "refused", "paid", "cancelled"],
          "draft",
        ),
      })
      .where(eq(documents.id, Number(payload.id)));
    return respond({ ok: true });
  }
  if (action === "createEmployee") {
    const fullName = clean(payload.fullName, 160);
    if (!fullName) return error("Le nom du collaborateur est obligatoire");
    const [row] = await db
      .insert(employees)
      .values({
        employeeNumber: clean(payload.employeeNumber, 60) || ref("EEG-RH"),
        fullName,
        jobTitle: clean(payload.jobTitle, 120),
        department: clean(payload.department, 100),
        email: clean(payload.email, 180),
        phone: clean(payload.phone, 50),
        qualification: clean(payload.qualification, 300),
      })
      .returning();
    return respond({ row }, { status: 201 });
  }
  if (action === "createLeaveRequest") {
    const employeeId = Number(payload.employeeId);
    const startDate = clean(payload.startDate, 20);
    const endDate = clean(payload.endDate, 20);
    if (!employeeId || !startDate || !endDate)
      return error("Collaborateur et dates obligatoires");
    const [row] = await db
      .insert(leaveRequests)
      .values({
        employeeId,
        leaveType: clean(payload.leaveType, 40) || "annual",
        startDate,
        endDate,
      })
      .returning();
    return respond({ row }, { status: 201 });
  }
  if (action === "updateLeaveStatus") {
    await db
      .update(leaveRequests)
      .set({
        status: allowed(
          payload.status,
          ["pending", "approved", "rejected", "cancelled"],
          "pending",
        ),
      })
      .where(eq(leaveRequests.id, Number(payload.id)));
    return respond({ ok: true });
  }
  if (action === "createTimeEntry") {
    const employeeId = Number(payload.employeeId);
    const workDate = clean(payload.workDate, 20);
    if (!employeeId || !workDate)
      return error("Collaborateur et date obligatoires");
    const [row] = await db
      .insert(timeEntries)
      .values({
        employeeId,
        projectId: Number(payload.projectId) || null,
        interventionId: Number(payload.interventionId) || null,
        workDate,
        hours: integer(payload.hours),
        description: clean(payload.description, 600),
      })
      .returning();
    return respond({ row }, { status: 201 });
  }
  if (action === "createQualityRecord") {
    const title = clean(payload.title, 220);
    if (!title) return error("Objet qualité obligatoire");
    const [row] = await db
      .insert(qualityRecords)
      .values({
        projectId: Number(payload.projectId) || null,
        recordType: clean(payload.recordType, 50) || "inspection",
        title,
        severity: clean(payload.severity, 30) || "low",
        owner: clean(payload.owner, 140),
        dueDate: clean(payload.dueDate, 20),
      })
      .returning();
    return respond({ row }, { status: 201 });
  }
  if (action === "updateQualityStatus") {
    await db
      .update(qualityRecords)
      .set({
        status: allowed(
          payload.status,
          ["open", "in_progress", "verified", "closed"],
          "open",
        ),
      })
      .where(eq(qualityRecords.id, Number(payload.id)));
    return respond({ ok: true });
  }
  if (action === "createHseEvent") {
    const title = clean(payload.title, 220);
    if (!title) return error("Objet HSE obligatoire");
    const [row] = await db
      .insert(hseEvents)
      .values({
        projectId: Number(payload.projectId) || null,
        eventType: clean(payload.eventType, 60) || "inspection",
        title,
        severity: clean(payload.severity, 30) || "low",
        actionOwner: clean(payload.actionOwner, 140),
        dueDate: clean(payload.dueDate, 20),
      })
      .returning();
    if (["high", "critical"].includes(row.severity))
      await db
        .insert(notifications)
        .values({
          companyId: requestedCompanyId,
          userEmail: user.email.toLowerCase(),
          title: "Alerte HSE",
          message: `${row.title} · gravité ${row.severity}`,
          type: "critical",
          entityType: "hse",
          entityId: row.id,
        });
    return respond({ row }, { status: 201 });
  }
  if (action === "updateHseStatus") {
    await db
      .update(hseEvents)
      .set({
        status: allowed(
          payload.status,
          ["open", "in_progress", "verified", "closed"],
          "open",
        ),
      })
      .where(eq(hseEvents.id, Number(payload.id)));
    return respond({ ok: true });
  }
  if (action === "createFleetVehicle") {
    const registration = clean(payload.registration, 60);
    const makeModel = clean(payload.makeModel, 160);
    if (!registration || !makeModel)
      return error("Immatriculation et véhicule obligatoires");
    const [row] = await db
      .insert(fleetVehicles)
      .values({
        registration,
        makeModel,
        vehicleType: clean(payload.vehicleType, 60) || "utility",
        driver: clean(payload.driver, 140),
        nextService: clean(payload.nextService, 20),
      })
      .returning();
    return respond({ row }, { status: 201 });
  }
  if (action === "updateFleetStatus") {
    await db
      .update(fleetVehicles)
      .set({
        status: allowed(
          payload.status,
          ["available", "assigned", "maintenance", "unavailable"],
          "available",
        ),
      })
      .where(eq(fleetVehicles.id, Number(payload.id)));
    return respond({ ok: true });
  }
  if (action === "createExpense") {
    const label = clean(payload.label, 220);
    const expenseDate = clean(payload.expenseDate, 20);
    if (!label || !expenseDate) return error("Libellé et date obligatoires");
    const [row] = await db
      .insert(expenseEntries)
      .values({
        projectId: Number(payload.projectId) || null,
        supplierId: Number(payload.supplierId) || null,
        category: clean(payload.category, 100) || "Divers",
        label,
        amountXof: integer(payload.amountXof),
        expenseDate,
      })
      .returning();
    return respond({ row }, { status: 201 });
  }
  if (action === "updateExpenseStatus") {
    await db
      .update(expenseEntries)
      .set({
        status: allowed(
          payload.status,
          ["pending", "approved", "paid", "rejected"],
          "pending",
        ),
      })
      .where(eq(expenseEntries.id, Number(payload.id)));
    return respond({ ok: true });
  }
  if (action === "createWorkOrder") {
    const title = clean(payload.title, 220);
    if (!title) return error("Ordre de travail obligatoire");
    const [row] = await db
      .insert(workOrders)
      .values({
        projectId: Number(payload.projectId) || null,
        reference: ref("OT"),
        title,
        plannedStart: clean(payload.plannedStart, 20),
        plannedEnd: clean(payload.plannedEnd, 20),
      })
      .returning();
    return respond({ row }, { status: 201 });
  }
  if (action === "updateWorkOrderProgress") {
    const progress = bounded(payload.progress);
    await db
      .update(workOrders)
      .set({
        progress,
        status:
          progress >= 100
            ? "completed"
            : progress > 0
              ? "in_progress"
              : "planned",
      })
      .where(eq(workOrders.id, Number(payload.id)));
    return respond({ ok: true });
  }
  if (action === "createTicket") {
    const clientId = Number(payload.clientId);
    const title = clean(payload.title, 220);
    if (!clientId || !title) return error("Client et objet obligatoires");
    const [row] = await db
      .insert(serviceTickets)
      .values({
        clientId,
        title,
        description: clean(payload.description, 1500),
        priority: clean(payload.priority, 20) || "normal",
        assignedTo: clean(payload.assignedTo, 140),
      })
      .returning();
    if (["high", "critical"].includes(row.priority))
      await db
        .insert(notifications)
        .values({
          companyId: requestedCompanyId,
          userEmail: user.email.toLowerCase(),
          title: "Ticket SAV prioritaire",
          message: row.title,
          type: "warning",
          entityType: "ticket",
          entityId: row.id,
        });
    return respond({ row }, { status: 201 });
  }
  if (action === "updateTicketStatus") {
    await db
      .update(serviceTickets)
      .set({
        status: allowed(
          payload.status,
          ["open", "assigned", "in_progress", "resolved", "closed"],
          "open",
        ),
      })
      .where(eq(serviceTickets.id, Number(payload.id)));
    return respond({ ok: true });
  }
  return error("Action inconnue");
}
