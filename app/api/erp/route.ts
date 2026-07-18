import { desc, eq } from "drizzle-orm";
import { getDb } from "../../../db";
import {
  clients,
  deals,
  documents,
  employees,
  expenseEntries,
  fleetVehicles,
  hseEvents,
  interventions,
  inventoryItems,
  journalEntries,
  journalLines,
  ledgerAccounts,
  leaveRequests,
  maintenanceAssets,
  notifications,
  payments,
  projectTasks,
  projects,
  purchaseOrders,
  qualityRecords,
  quoteRequests,
  salesOrders,
  serviceTickets,
  suppliers,
  timeEntries,
  workOrders,
} from "../../../db/schema";
import { getCrmUser } from "../../crm/auth";

const error = (message: string, status = 400) => Response.json({ error: message }, { status });
const clean = (value: unknown, max = 500) => String(value || "").trim().slice(0, max);
const integer = (value: unknown) => Math.max(0, Math.round(Number(value) || 0));
const bounded = (value: unknown, max = 100) => Math.min(max, integer(value));
const ref = (prefix: string) => `${prefix}-${new Date().getFullYear()}-${String(Date.now()).slice(-7)}`;
const allowed = (value: unknown, values: string[], fallback: string) => values.includes(String(value)) ? String(value) : fallback;

export async function GET() {
  if (!(await getCrmUser())) return error("Accès refusé", 403);
  const db = getDb();
  const existingAccounts = await db.select({ id: ledgerAccounts.id }).from(ledgerAccounts).limit(1);
  if (!existingAccounts.length) {
    await db.insert(ledgerAccounts).values([
      { code: "401", name: "Fournisseurs", accountType: "liability" },
      { code: "411", name: "Clients", accountType: "asset" },
      { code: "443", name: "TVA facturée", accountType: "liability" },
      { code: "445", name: "TVA récupérable", accountType: "asset" },
      { code: "521", name: "Banque", accountType: "asset" },
      { code: "571", name: "Caisse", accountType: "asset" },
      { code: "601", name: "Achats de marchandises", accountType: "expense" },
      { code: "622", name: "Services extérieurs", accountType: "expense" },
      { code: "701", name: "Ventes de marchandises", accountType: "revenue" },
      { code: "706", name: "Prestations de services", accountType: "revenue" },
    ]).onConflictDoNothing();
  }
  const [
    clientRows, dealRows, documentRows, paymentRows, requestRows, projectRows,
    taskRows, interventionRows, assetRows, inventoryRows, ticketRows, hseRows,
    supplierRows, saleRows, purchaseRows, employeeRows, leaveRows, timeRows,
    qualityRows, fleetRows, expenseRows, workOrderRows, accountRows, journalRows, journalLineRows,
  ] = await Promise.all([
    db.select().from(clients).orderBy(desc(clients.id)),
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
  ]);
  return Response.json({
    clients: clientRows, deals: dealRows, documents: documentRows, payments: paymentRows,
    quoteRequests: requestRows, projects: projectRows, tasks: taskRows,
    interventions: interventionRows, assets: assetRows, inventory: inventoryRows,
    tickets: ticketRows, hseEvents: hseRows, suppliers: supplierRows,
    salesOrders: saleRows, purchaseOrders: purchaseRows, employees: employeeRows,
    leaveRequests: leaveRows, timeEntries: timeRows, qualityRecords: qualityRows,
    fleetVehicles: fleetRows, expenses: expenseRows, workOrders: workOrderRows,
    ledgerAccounts: accountRows, journalEntries: journalRows, journalLines: journalLineRows,
  });
}

export async function POST(request: Request) {
  const user = await getCrmUser();
  if (!user) return error("Accès refusé", 403);
  const payload = await request.json() as Record<string, unknown>;
  const action = clean(payload.action, 80);
  const db = getDb();

  if (action === "createLedgerAccount") {
    const code = clean(payload.code, 20); const name = clean(payload.name, 160);
    if (!code || !name) return error("Code et intitulé du compte obligatoires");
    const [row] = await db.insert(ledgerAccounts).values({ code, name, accountType: allowed(payload.accountType, ["asset", "liability", "equity", "revenue", "expense"], "asset") }).returning();
    return Response.json({ row }, { status: 201 });
  }
  if (action === "createJournalEntry") {
    const entryDate = clean(payload.entryDate, 20); const label = clean(payload.label, 220);
    const debitAccountId = Number(payload.debitAccountId); const creditAccountId = Number(payload.creditAccountId); const amountXof = integer(payload.amountXof);
    if (!entryDate || !label || !debitAccountId || !creditAccountId || debitAccountId === creditAccountId || !amountXof) return error("Écriture incomplète : deux comptes distincts et un montant positif sont requis");
    const [entry] = await db.insert(journalEntries).values({ number: ref("ECR"), entryDate, label, reference: clean(payload.reference, 100), createdBy: user.email.toLowerCase() }).returning();
    const common = { entryId: entry.id, projectId: Number(payload.projectId) || null, clientId: Number(payload.clientId) || null, supplierId: Number(payload.supplierId) || null, memo: clean(payload.memo, 300) };
    await db.insert(journalLines).values([
      { ...common, accountId: debitAccountId, debitXof: amountXof, creditXof: 0 },
      { ...common, accountId: creditAccountId, debitXof: 0, creditXof: amountXof },
    ]);
    return Response.json({ row: entry }, { status: 201 });
  }
  if (action === "postJournalEntry") {
    const entryId = Number(payload.id);
    const lines = await db.select().from(journalLines).where(eq(journalLines.entryId, entryId));
    const debit = lines.reduce((sum, line) => sum + line.debitXof, 0); const credit = lines.reduce((sum, line) => sum + line.creditXof, 0);
    if (!lines.length || debit <= 0 || debit !== credit) return error("L’écriture n’est pas équilibrée");
    await db.update(journalEntries).set({ status: "posted" }).where(eq(journalEntries.id, entryId));
    return Response.json({ ok: true });
  }

  if (action === "createClient") {
    const name = clean(payload.name, 140); if (!name) return error("Le nom est obligatoire");
    const [row] = await db.insert(clients).values({ name, company: clean(payload.company, 180), email: clean(payload.email, 180), phone: clean(payload.phone, 50) }).returning();
    return Response.json({ row }, { status: 201 });
  }
  if (action === "createDeal") {
    const clientId = Number(payload.clientId); const title = clean(payload.title, 220);
    if (!clientId || !title) return error("Client et opportunité obligatoires");
    const [row] = await db.insert(deals).values({ clientId, title, valueXof: integer(payload.valueXof), nextAction: clean(payload.nextAction, 300) }).returning();
    return Response.json({ row }, { status: 201 });
  }
  if (action === "updateDealStage") {
    await db.update(deals).set({ stage: allowed(payload.status, ["qualification", "proposal", "negotiation", "won", "lost"], "qualification") }).where(eq(deals.id, Number(payload.id)));
    return Response.json({ ok: true });
  }
  if (action === "createSalesOrder") {
    const clientId = Number(payload.clientId); const title = clean(payload.title, 220);
    if (!clientId || !title) return error("Client et objet obligatoires");
    const [row] = await db.insert(salesOrders).values({ clientId, dealId: Number(payload.dealId) || null, number: ref("CMD"), title, totalXof: integer(payload.totalXof), deliveryDate: clean(payload.deliveryDate, 20) }).returning();
    return Response.json({ row }, { status: 201 });
  }
  if (action === "updateSalesOrderStatus") {
    await db.update(salesOrders).set({ status: allowed(payload.status, ["draft", "confirmed", "in_progress", "delivered", "cancelled"], "draft") }).where(eq(salesOrders.id, Number(payload.id)));
    return Response.json({ ok: true });
  }
  if (action === "createSupplier") {
    const name = clean(payload.name, 180); if (!name) return error("Le fournisseur est obligatoire");
    const [row] = await db.insert(suppliers).values({ name, contactName: clean(payload.contactName, 140), email: clean(payload.email, 180), phone: clean(payload.phone, 50), taxId: clean(payload.taxId, 80) }).returning();
    return Response.json({ row }, { status: 201 });
  }
  if (action === "createPurchaseOrder") {
    const supplierId = Number(payload.supplierId); const title = clean(payload.title, 220);
    if (!supplierId || !title) return error("Fournisseur et objet obligatoires");
    const [row] = await db.insert(purchaseOrders).values({ supplierId, projectId: Number(payload.projectId) || null, number: ref("ACH"), title, totalXof: integer(payload.totalXof), expectedDate: clean(payload.expectedDate, 20) }).returning();
    return Response.json({ row }, { status: 201 });
  }
  if (action === "updatePurchaseOrderStatus") {
    await db.update(purchaseOrders).set({ status: allowed(payload.status, ["draft", "approved", "ordered", "received", "cancelled"], "draft") }).where(eq(purchaseOrders.id, Number(payload.id)));
    return Response.json({ ok: true });
  }
  if (action === "createProject") {
    const clientId = Number(payload.clientId); const name = clean(payload.name, 220);
    if (!clientId || !name) return error("Client et projet obligatoires");
    const [row] = await db.insert(projects).values({ clientId, name, manager: clean(payload.manager, 140), budgetXof: integer(payload.budgetXof), deadline: clean(payload.deadline, 20) }).returning();
    return Response.json({ row }, { status: 201 });
  }
  if (action === "updateProjectProgress") {
    const progress = bounded(payload.progress);
    await db.update(projects).set({ progress, status: progress >= 100 ? "completed" : progress > 0 ? "active" : "planned" }).where(eq(projects.id, Number(payload.id)));
    return Response.json({ ok: true });
  }
  if (action === "createTask") {
    const projectId = Number(payload.projectId); const title = clean(payload.title, 220);
    if (!projectId || !title) return error("Projet et tâche obligatoires");
    const [row] = await db.insert(projectTasks).values({ projectId, title, assignee: clean(payload.assignee, 140), plannedHours: integer(payload.plannedHours), dueDate: clean(payload.dueDate, 20) }).returning();
    return Response.json({ row }, { status: 201 });
  }
  if (action === "updateTaskStatus") {
    await db.update(projectTasks).set({ status: allowed(payload.status, ["todo", "in_progress", "blocked", "done"], "todo") }).where(eq(projectTasks.id, Number(payload.id)));
    return Response.json({ ok: true });
  }
  if (action === "createIntervention") {
    const clientId = Number(payload.clientId); const title = clean(payload.title, 220);
    if (!clientId || !title) return error("Client et intervention obligatoires");
    const [row] = await db.insert(interventions).values({ clientId, projectId: Number(payload.projectId) || null, title, interventionType: clean(payload.interventionType, 40) || "corrective", priority: clean(payload.priority, 20) || "normal", technician: clean(payload.technician, 140), scheduledAt: clean(payload.scheduledAt, 40), site: clean(payload.site, 220) }).returning();
    return Response.json({ row }, { status: 201 });
  }
  if (action === "updateInterventionStatus") {
    await db.update(interventions).set({ status: allowed(payload.status, ["planned", "assigned", "on_site", "completed", "cancelled"], "planned") }).where(eq(interventions.id, Number(payload.id)));
    return Response.json({ ok: true });
  }
  if (action === "createAsset") {
    const clientId = Number(payload.clientId); const name = clean(payload.name, 220);
    if (!clientId || !name) return error("Client et équipement obligatoires");
    const [row] = await db.insert(maintenanceAssets).values({ clientId, name, serialNumber: clean(payload.serialNumber, 100), location: clean(payload.location, 200), maintenancePlan: clean(payload.maintenancePlan, 60) || "preventive", nextMaintenance: clean(payload.nextMaintenance, 20) }).returning();
    return Response.json({ row }, { status: 201 });
  }
  if (action === "createInventoryItem") {
    const name = clean(payload.name, 220); if (!name) return error("Désignation obligatoire");
    const [row] = await db.insert(inventoryItems).values({ sku: clean(payload.sku, 80) || ref("EEG"), name, category: clean(payload.category, 100) || "Consommable", quantity: integer(payload.quantity), minimumStock: integer(payload.minimumStock), unit: clean(payload.unit, 30) || "unité", location: clean(payload.location, 160) }).returning();
    return Response.json({ row }, { status: 201 });
  }
  if (action === "updateInventoryQuantity") {
    const quantity = integer(payload.quantity); const id = Number(payload.id);
    await db.update(inventoryItems).set({ quantity }).where(eq(inventoryItems.id, id));
    const [item] = await db.select().from(inventoryItems).where(eq(inventoryItems.id, id)).limit(1);
    if (item && quantity <= item.minimumStock) await db.insert(notifications).values({ userEmail: user.email.toLowerCase(), title: "Seuil de stock atteint", message: `${item.name} : ${quantity} ${item.unit} disponibles`, type: "warning", entityType: "inventory", entityId: item.id });
    return Response.json({ ok: true });
  }
  if (action === "createDocument") {
    const clientId = Number(payload.clientId); const title = clean(payload.title, 220); const kind = payload.kind === "invoice" ? "invoice" : "quote";
    if (!clientId || !title) return error("Client et objet obligatoires");
    const [row] = await db.insert(documents).values({ clientId, dealId: Number(payload.dealId) || null, kind, number: ref(kind === "invoice" ? "FAC" : "DEV"), title, totalXof: integer(payload.totalXof), depositPercent: bounded(payload.depositPercent), dueDate: clean(payload.dueDate, 20), notes: clean(payload.notes, 2000), paymentToken: crypto.randomUUID().replaceAll("-", "") }).returning();
    return Response.json({ row }, { status: 201 });
  }
  if (action === "updateDocumentStatus") {
    await db.update(documents).set({ status: allowed(payload.status, ["draft", "sent", "accepted", "paid", "cancelled"], "draft") }).where(eq(documents.id, Number(payload.id)));
    return Response.json({ ok: true });
  }
  if (action === "createEmployee") {
    const fullName = clean(payload.fullName, 160); if (!fullName) return error("Le nom du collaborateur est obligatoire");
    const [row] = await db.insert(employees).values({ employeeNumber: clean(payload.employeeNumber, 60) || ref("EEG-RH"), fullName, jobTitle: clean(payload.jobTitle, 120), department: clean(payload.department, 100), email: clean(payload.email, 180), phone: clean(payload.phone, 50), qualification: clean(payload.qualification, 300) }).returning();
    return Response.json({ row }, { status: 201 });
  }
  if (action === "createLeaveRequest") {
    const employeeId = Number(payload.employeeId); const startDate = clean(payload.startDate, 20); const endDate = clean(payload.endDate, 20);
    if (!employeeId || !startDate || !endDate) return error("Collaborateur et dates obligatoires");
    const [row] = await db.insert(leaveRequests).values({ employeeId, leaveType: clean(payload.leaveType, 40) || "annual", startDate, endDate }).returning();
    return Response.json({ row }, { status: 201 });
  }
  if (action === "updateLeaveStatus") {
    await db.update(leaveRequests).set({ status: allowed(payload.status, ["pending", "approved", "rejected", "cancelled"], "pending") }).where(eq(leaveRequests.id, Number(payload.id)));
    return Response.json({ ok: true });
  }
  if (action === "createTimeEntry") {
    const employeeId = Number(payload.employeeId); const workDate = clean(payload.workDate, 20);
    if (!employeeId || !workDate) return error("Collaborateur et date obligatoires");
    const [row] = await db.insert(timeEntries).values({ employeeId, projectId: Number(payload.projectId) || null, interventionId: Number(payload.interventionId) || null, workDate, hours: integer(payload.hours), description: clean(payload.description, 600) }).returning();
    return Response.json({ row }, { status: 201 });
  }
  if (action === "createQualityRecord") {
    const title = clean(payload.title, 220); if (!title) return error("Objet qualité obligatoire");
    const [row] = await db.insert(qualityRecords).values({ projectId: Number(payload.projectId) || null, recordType: clean(payload.recordType, 50) || "inspection", title, severity: clean(payload.severity, 30) || "low", owner: clean(payload.owner, 140), dueDate: clean(payload.dueDate, 20) }).returning();
    return Response.json({ row }, { status: 201 });
  }
  if (action === "updateQualityStatus") {
    await db.update(qualityRecords).set({ status: allowed(payload.status, ["open", "in_progress", "verified", "closed"], "open") }).where(eq(qualityRecords.id, Number(payload.id)));
    return Response.json({ ok: true });
  }
  if (action === "createHseEvent") {
    const title = clean(payload.title, 220); if (!title) return error("Objet HSE obligatoire");
    const [row] = await db.insert(hseEvents).values({ projectId: Number(payload.projectId) || null, eventType: clean(payload.eventType, 60) || "inspection", title, severity: clean(payload.severity, 30) || "low", actionOwner: clean(payload.actionOwner, 140), dueDate: clean(payload.dueDate, 20) }).returning();
    if (["high", "critical"].includes(row.severity)) await db.insert(notifications).values({ userEmail: user.email.toLowerCase(), title: "Alerte HSE", message: `${row.title} · gravité ${row.severity}`, type: "critical", entityType: "hse", entityId: row.id });
    return Response.json({ row }, { status: 201 });
  }
  if (action === "updateHseStatus") {
    await db.update(hseEvents).set({ status: allowed(payload.status, ["open", "in_progress", "verified", "closed"], "open") }).where(eq(hseEvents.id, Number(payload.id)));
    return Response.json({ ok: true });
  }
  if (action === "createFleetVehicle") {
    const registration = clean(payload.registration, 60); const makeModel = clean(payload.makeModel, 160);
    if (!registration || !makeModel) return error("Immatriculation et véhicule obligatoires");
    const [row] = await db.insert(fleetVehicles).values({ registration, makeModel, vehicleType: clean(payload.vehicleType, 60) || "utility", driver: clean(payload.driver, 140), nextService: clean(payload.nextService, 20) }).returning();
    return Response.json({ row }, { status: 201 });
  }
  if (action === "updateFleetStatus") {
    await db.update(fleetVehicles).set({ status: allowed(payload.status, ["available", "assigned", "maintenance", "unavailable"], "available") }).where(eq(fleetVehicles.id, Number(payload.id)));
    return Response.json({ ok: true });
  }
  if (action === "createExpense") {
    const label = clean(payload.label, 220); const expenseDate = clean(payload.expenseDate, 20);
    if (!label || !expenseDate) return error("Libellé et date obligatoires");
    const [row] = await db.insert(expenseEntries).values({ projectId: Number(payload.projectId) || null, supplierId: Number(payload.supplierId) || null, category: clean(payload.category, 100) || "Divers", label, amountXof: integer(payload.amountXof), expenseDate }).returning();
    return Response.json({ row }, { status: 201 });
  }
  if (action === "updateExpenseStatus") {
    await db.update(expenseEntries).set({ status: allowed(payload.status, ["pending", "approved", "paid", "rejected"], "pending") }).where(eq(expenseEntries.id, Number(payload.id)));
    return Response.json({ ok: true });
  }
  if (action === "createWorkOrder") {
    const title = clean(payload.title, 220); if (!title) return error("Ordre de travail obligatoire");
    const [row] = await db.insert(workOrders).values({ projectId: Number(payload.projectId) || null, reference: ref("OT"), title, plannedStart: clean(payload.plannedStart, 20), plannedEnd: clean(payload.plannedEnd, 20) }).returning();
    return Response.json({ row }, { status: 201 });
  }
  if (action === "updateWorkOrderProgress") {
    const progress = bounded(payload.progress);
    await db.update(workOrders).set({ progress, status: progress >= 100 ? "completed" : progress > 0 ? "in_progress" : "planned" }).where(eq(workOrders.id, Number(payload.id)));
    return Response.json({ ok: true });
  }
  if (action === "createTicket") {
    const clientId = Number(payload.clientId); const title = clean(payload.title, 220);
    if (!clientId || !title) return error("Client et objet obligatoires");
    const [row] = await db.insert(serviceTickets).values({ clientId, title, description: clean(payload.description, 1500), priority: clean(payload.priority, 20) || "normal", assignedTo: clean(payload.assignedTo, 140) }).returning();
    if (["high", "critical"].includes(row.priority)) await db.insert(notifications).values({ userEmail: user.email.toLowerCase(), title: "Ticket SAV prioritaire", message: row.title, type: "warning", entityType: "ticket", entityId: row.id });
    return Response.json({ row }, { status: 201 });
  }
  if (action === "updateTicketStatus") {
    await db.update(serviceTickets).set({ status: allowed(payload.status, ["open", "assigned", "in_progress", "resolved", "closed"], "open") }).where(eq(serviceTickets.id, Number(payload.id)));
    return Response.json({ ok: true });
  }
  return error("Action inconnue");
}
