import { and, desc, eq } from "drizzle-orm";
import { getDb } from "../../../../../db";
import { documents, payments } from "../../../../../db/schema";
import { waveFetch } from "../../../../../lib/wave";

type Checkout = { id?: string; amount?: string; currency?: string; checkout_status?: string; payment_status?: string; client_reference?: string; transaction_id?: string };

export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get("token") || "";
  let sessionId = url.searchParams.get("session") || "";
  const db = getDb();
  if (!sessionId && token) {
    const [document] = await db.select().from(documents).where(eq(documents.paymentToken, token)).limit(1);
    if (document) {
      const [pending] = await db.select().from(payments).where(and(eq(payments.documentId, document.id), eq(payments.provider, "wave"), eq(payments.status, "pending"))).orderBy(desc(payments.id)).limit(1);
      sessionId = pending?.providerTransactionId || "";
    }
  }
  if (!sessionId) return Response.redirect(new URL(`/pay/${token}?status=pending`, url.origin));
  let response: Response;
  try { response = await waveFetch(`/v1/checkout/sessions/${encodeURIComponent(sessionId)}`); }
  catch { return Response.redirect(new URL(`/pay/${token}?status=failed`, url.origin)); }
  const result = await response.json() as Checkout;
  const [payment] = await db.select().from(payments).where(eq(payments.providerTransactionId, sessionId)).limit(1);
  const valid = response.ok && payment && result.id === sessionId && result.client_reference === payment.reference && result.currency === "XOF" && result.checkout_status === "complete" && result.payment_status === "succeeded" && Number(result.amount) >= payment.amountXof;
  if (valid && payment) {
    await db.update(payments).set({ status: "paid", providerTransactionId: result.transaction_id || sessionId }).where(eq(payments.id, payment.id));
    await db.update(documents).set({ status: "paid" }).where(eq(documents.id, payment.documentId));
  }
  return Response.redirect(new URL(`/pay/${token}?status=${valid ? "success" : "pending"}`, url.origin));
}
