import { desc, eq } from "drizzle-orm";
import { getDb } from "../../../db";
import { clients, deals, documents, payments } from "../../../db/schema";
import { getCrmUser } from "../../crm/auth";

const jsonError = (message: string, status = 400) => Response.json({ error: message }, { status });
const money = (value: unknown) => Math.max(0, Math.round(Number(value) || 0));

export async function GET() {
  if (!(await getCrmUser())) return jsonError("Accès refusé", 403);
  const db = getDb();
  const [clientRows, dealRows, documentRows, paymentRows] = await Promise.all([
    db.select().from(clients).orderBy(desc(clients.id)),
    db.select().from(deals).orderBy(desc(deals.id)),
    db.select().from(documents).orderBy(desc(documents.id)),
    db.select().from(payments).orderBy(desc(payments.id)),
  ]);
  return Response.json({ clients: clientRows, deals: dealRows, documents: documentRows, payments: paymentRows });
}

export async function POST(request: Request) {
  if (!(await getCrmUser())) return jsonError("Accès refusé", 403);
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
  return jsonError("Action inconnue");
}
