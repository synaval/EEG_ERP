import { desc, eq } from "drizzle-orm";
import { getDb } from "../../../db";
import { clients, deals, documents, hseEvents, interventions, inventoryItems, maintenanceAssets, payments, projects, quoteRequests, serviceTickets } from "../../../db/schema";
import { getErpSession } from "../../crm/auth";

const jsonError = (message: string, status = 400) => Response.json({ error: message }, { status });
const money = (value: unknown) => Math.max(0, Math.round(Number(value) || 0));

export async function GET() {
  const session = await getErpSession();
  if (!session?.isSuperAdmin) return jsonError("Accès refusé", 403);
  const db = getDb();
  const [clientRows, dealRows, documentRows, paymentRows, quoteRequestRows, projectRows, interventionRows, assetRows, inventoryRows, ticketRows, hseRows] = await Promise.all([
    db.select().from(clients).orderBy(desc(clients.id)),
    db.select().from(deals).orderBy(desc(deals.id)),
    db.select().from(documents).orderBy(desc(documents.id)),
    db.select().from(payments).orderBy(desc(payments.id)),
    db.select().from(quoteRequests).orderBy(desc(quoteRequests.id)),
    db.select().from(projects).orderBy(desc(projects.id)),
    db.select().from(interventions).orderBy(desc(interventions.id)),
    db.select().from(maintenanceAssets).orderBy(desc(maintenanceAssets.id)),
    db.select().from(inventoryItems).orderBy(desc(inventoryItems.id)),
    db.select().from(serviceTickets).orderBy(desc(serviceTickets.id)),
    db.select().from(hseEvents).orderBy(desc(hseEvents.id)),
  ]);
  return Response.json({ clients: clientRows, deals: dealRows, documents: documentRows, payments: paymentRows, quoteRequests: quoteRequestRows, projects: projectRows, interventions: interventionRows, assets: assetRows, inventory: inventoryRows, tickets: ticketRows, hseEvents: hseRows });
}

export async function POST(request: Request) {
  const session = await getErpSession();
  if (!session?.isSuperAdmin) return jsonError("Accès refusé", 403);
  const payload = await request.json() as Record<string, unknown>;
  const action = String(payload.action || "");
  const db = getDb();

  if (action === "createClient") {
    const name = String(payload.name || "").trim();
    if (!name) return jsonError("Le nom est obligatoire");
    const [row] = await db.insert(clients).values({ name, company: String(payload.company || "").trim(), email: String(payload.email || "").trim(), phone: String(payload.phone || "").trim() }).returning();
    return Response.json({ row }, { status: 201 });
  }
  if (action === "createDeal") {
    const clientId = Number(payload.clientId);
    const title = String(payload.title || "").trim();
    if (!clientId || !title) return jsonError("Client et intitulé obligatoires");
    const [row] = await db.insert(deals).values({ clientId, title, valueXof: money(payload.valueXof), nextAction: String(payload.nextAction || "").trim() }).returning();
    return Response.json({ row }, { status: 201 });
  }
  if (action === "updateDealStage") {
    const id = Number(payload.id);
    const stage = String(payload.stage || "");
    if (!id || !["qualification", "proposal", "negotiation", "won", "lost"].includes(stage)) return jsonError("Étape invalide");
    await db.update(deals).set({ stage }).where(eq(deals.id, id));
    return Response.json({ ok: true });
  }
  if (action === "createDocument") {
    const clientId = Number(payload.clientId);
    const title = String(payload.title || "").trim();
    const kind = payload.kind === "invoice" ? "invoice" : "quote";
    if (!clientId || !title) return jsonError("Client et objet obligatoires");
    const prefix = kind === "invoice" ? "FAC" : "DEV";
    const number = `${prefix}-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
    const [row] = await db.insert(documents).values({ clientId, dealId: Number(payload.dealId) || null, kind, number, title, totalXof: money(payload.totalXof), depositPercent: Math.min(100, Math.max(0, Number(payload.depositPercent) || 0)), dueDate: String(payload.dueDate || ""), notes: String(payload.notes || ""), paymentToken: crypto.randomUUID().replaceAll("-", "") }).returning();
    return Response.json({ row }, { status: 201 });
  }
  if (action === "updateDocumentStatus") {
    const id = Number(payload.id);
    const status = String(payload.status || "");
    if (!id || !["draft", "sent", "accepted", "paid", "cancelled"].includes(status)) return jsonError("Statut invalide");
    await db.update(documents).set({ status }).where(eq(documents.id, id));
    return Response.json({ ok: true });
  }
  if (action === "createProject") {
    const clientId = Number(payload.clientId); const name = String(payload.name || "").trim();
    if (!clientId || !name) return jsonError("Client et projet obligatoires");
    const [row] = await db.insert(projects).values({ clientId, name, budgetXof: money(payload.budgetXof), manager: String(payload.manager || "").trim(), deadline: String(payload.deadline || "") }).returning();
    return Response.json({ row }, { status: 201 });
  }
  if (action === "updateProjectProgress") {
    const id = Number(payload.id); const progress = Math.min(100, Math.max(0, Number(payload.progress) || 0));
    if (!id) return jsonError("Projet invalide");
    await db.update(projects).set({ progress, status: progress >= 100 ? "completed" : "active" }).where(eq(projects.id, id));
    return Response.json({ ok: true });
  }
  if (action === "createIntervention") {
    const clientId = Number(payload.clientId); const title = String(payload.title || "").trim();
    if (!clientId || !title) return jsonError("Client et intervention obligatoires");
    const [row] = await db.insert(interventions).values({ clientId, projectId: Number(payload.projectId) || null, title, interventionType: String(payload.interventionType || "corrective"), priority: String(payload.priority || "normal"), technician: String(payload.technician || "").trim(), scheduledAt: String(payload.scheduledAt || ""), site: String(payload.site || "").trim() }).returning();
    return Response.json({ row }, { status: 201 });
  }
  if (action === "createAsset") {
    const clientId = Number(payload.clientId); const name = String(payload.name || "").trim();
    if (!clientId || !name) return jsonError("Client et équipement obligatoires");
    const [row] = await db.insert(maintenanceAssets).values({ clientId, name, serialNumber: String(payload.serialNumber || "").trim(), location: String(payload.location || "").trim(), maintenancePlan: String(payload.maintenancePlan || "preventive"), nextMaintenance: String(payload.nextMaintenance || "") }).returning();
    return Response.json({ row }, { status: 201 });
  }
  if (action === "createInventoryItem") {
    const name = String(payload.name || "").trim(); const sku = String(payload.sku || `EEG-${Date.now()}`).trim();
    if (!name) return jsonError("Désignation obligatoire");
    const [row] = await db.insert(inventoryItems).values({ sku, name, category: String(payload.category || "Consommable"), quantity: money(payload.quantity), minimumStock: money(payload.minimumStock), unit: String(payload.unit || "unité"), location: String(payload.location || "").trim() }).returning();
    return Response.json({ row }, { status: 201 });
  }
  if (action === "createTicket") {
    const clientId = Number(payload.clientId); const title = String(payload.title || "").trim();
    if (!clientId || !title) return jsonError("Client et objet obligatoires");
    const [row] = await db.insert(serviceTickets).values({ clientId, title, description: String(payload.description || ""), priority: String(payload.priority || "normal"), assignedTo: String(payload.assignedTo || "").trim() }).returning();
    return Response.json({ row }, { status: 201 });
  }
  if (action === "createHseEvent") {
    const title = String(payload.title || "").trim(); if (!title) return jsonError("Objet HSE obligatoire");
    const [row] = await db.insert(hseEvents).values({ projectId: Number(payload.projectId) || null, eventType: String(payload.eventType || "inspection"), title, severity: String(payload.severity || "low"), actionOwner: String(payload.actionOwner || "").trim(), dueDate: String(payload.dueDate || "") }).returning();
    return Response.json({ row }, { status: 201 });
  }
  return jsonError("Action inconnue");
}
