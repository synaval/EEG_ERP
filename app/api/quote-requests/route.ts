import { getDb } from "../../../db";
import { clients, deals, quoteRequests } from "../../../db/schema";

const clean = (value: unknown, max = 500) => String(value || "").trim().slice(0, max);

export async function POST(request: Request) {
  const payload = await request.json() as Record<string, unknown>;
  if (clean(payload.website)) return Response.json({ ok: true });
  const contactName = clean(payload.contactName, 120);
  const phone = clean(payload.phone, 40);
  const service = clean(payload.service, 100);
  const description = clean(payload.description, 3000);
  if (!contactName || !phone || !service || description.length < 15) {
    return Response.json({ error: "Veuillez renseigner le contact, le téléphone, le service et une description suffisamment précise." }, { status: 400 });
  }
  const company = clean(payload.company, 160);
  const email = clean(payload.email, 180);
  const db = getDb();
  const [client] = await db.insert(clients).values({ name: contactName, company, email, phone, status: "prospect" }).returning();
  const [requestRow] = await db.insert(quoteRequests).values({ contactName, company, email, phone, service, description, siteLocation: clean(payload.siteLocation, 250), budgetRange: clean(payload.budgetRange, 80) }).returning();
  await db.insert(deals).values({ clientId: client.id, title: `${service} — demande web #${requestRow.id}`, stage: "qualification", valueXof: 0, nextAction: "Qualifier la demande et rappeler le prospect" });
  return Response.json({ ok: true, reference: `EEG-WEB-${String(requestRow.id).padStart(5, "0")}` }, { status: 201 });
}
