import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { getDb } from "../../../../db";
import { documents, payments, clients } from "../../../../db/schema";

export async function POST(request: Request) {
  const { token } = await request.json() as { token?: string };
  if (!token) return Response.json({ error: "Lien invalide" }, { status: 400 });
  const db = getDb();
  const [doc] = await db.select().from(documents).where(eq(documents.paymentToken, token)).limit(1);
  if (!doc) return Response.json({ error: "Document introuvable" }, { status: 404 });
  const [client] = await db.select().from(clients).where(eq(clients.id, doc.clientId)).limit(1);
  const amount = doc.depositPercent > 0 ? Math.round(doc.totalXof * doc.depositPercent / 100) : doc.totalXof;
  const runtime = env as unknown as Record<string, string | undefined>;
  const secret = runtime.FLW_SECRET_KEY;
  if (!secret) return Response.json({ error: "Paiement Flutterwave en attente d’activation", setupRequired: true }, { status: 503 });
  const reference = `EXP-${doc.number}-${Date.now()}`;
  const origin = new URL(request.url).origin;
  const response = await fetch("https://api.flutterwave.com/v3/payments", { method: "POST", headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" }, body: JSON.stringify({ tx_ref: reference, amount, currency: "XOF", redirect_url: `${origin}/api/payments/flutterwave/verify?token=${token}`, customer: { email: client?.email || "exploit.engin@gmail.com", name: client?.name || "Client", phonenumber: client?.phone || "" }, customizations: { title: "Exploit Engineering", description: `${doc.kind === "quote" ? "Acompte" : "Paiement"} ${doc.number}` } }) });
  const data = await response.json() as { status?: string; message?: string; data?: { link?: string } };
  if (!response.ok || !data.data?.link) return Response.json({ error: data.message || "Impossible d’initier le paiement" }, { status: 502 });
  await db.insert(payments).values({ documentId: doc.id, amountXof: amount, reference }).onConflictDoNothing();
  return Response.json({ link: data.data.link });
}
