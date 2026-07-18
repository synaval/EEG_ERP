import { eq } from "drizzle-orm";
import { getDb } from "../../../../db";
import { clients, documents } from "../../../../db/schema";

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token") || "";
  const db = getDb();
  const [doc] = await db.select().from(documents).where(eq(documents.paymentToken, token)).limit(1);
  if (!doc) return Response.json({ error: "Document introuvable" }, { status: 404 });
  const [client] = await db.select({ name: clients.name, company: clients.company }).from(clients).where(eq(clients.id, doc.clientId)).limit(1);
  return Response.json({ document: { number: doc.number, kind: doc.kind, title: doc.title, totalXof: doc.totalXof, depositPercent: doc.depositPercent, status: doc.status, dueDate: doc.dueDate }, client });
}
