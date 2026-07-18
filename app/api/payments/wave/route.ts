import { eq } from "drizzle-orm";
import { getDb } from "../../../../db";
import { clients, documents, payments } from "../../../../db/schema";
import { waveFetch } from "../../../../lib/wave";

type Checkout = { id?: string; wave_launch_url?: string; error?: { message?: string } };

export async function POST(request: Request) {
  const { token } = await request.json() as { token?: string };
  if (!token) return Response.json({ error: "Lien invalide" }, { status: 400 });
  const db = getDb();
  const [doc] = await db.select().from(documents).where(eq(documents.paymentToken, token)).limit(1);
  if (!doc) return Response.json({ error: "Document introuvable" }, { status: 404 });
  const [client] = await db.select().from(clients).where(eq(clients.id, doc.clientId)).limit(1);
  const amount = doc.depositPercent > 0 ? Math.round(doc.totalXof * doc.depositPercent / 100) : doc.totalXof;
  const reference = `WAVE-${doc.number}-${Date.now()}`;
  const origin = new URL(request.url).origin;
  const payload: Record<string, string> = { amount: String(amount), currency: "XOF", client_reference: reference, error_url: `${origin}/pay/${token}?status=failed`, success_url: `${origin}/api/payments/wave/verify?token=${token}` };
  if (client?.phone?.startsWith("+")) payload.restrict_payer_mobile = client.phone.replaceAll(" ", "");
  let response: Response;
  try { response = await waveFetch("/v1/checkout/sessions", { method: "POST", body: JSON.stringify(payload) }); }
  catch (cause) { return Response.json({ error: cause instanceof Error && cause.message === "WAVE_SETUP_REQUIRED" ? "Paiement Wave en attente d’activation" : "Connexion Wave impossible", setupRequired: true }, { status: 503 }); }
  const result = await response.json() as Checkout;
  if (!response.ok || !result.id || !result.wave_launch_url) return Response.json({ error: result.error?.message || "Impossible d’initier le paiement Wave" }, { status: 502 });
  await db.insert(payments).values({ documentId: doc.id, amountXof: amount, status: "pending", provider: "wave", reference, providerTransactionId: result.id }).onConflictDoNothing();
  return Response.json({ link: result.wave_launch_url, sessionId: result.id });
}
