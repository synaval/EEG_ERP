import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { getDb } from "../../../../../db";
import { documents, payments } from "../../../../../db/schema";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const transactionId = url.searchParams.get("transaction_id");
  const reference = url.searchParams.get("tx_ref");
  const token = url.searchParams.get("token") || "";
  const runtime = env as unknown as Record<string, string | undefined>;
  if (!transactionId || !reference || !runtime.FLW_SECRET_KEY) return Response.redirect(new URL(`/pay/${token}?status=failed`, url.origin));
  const response = await fetch(`https://api.flutterwave.com/v3/transactions/${encodeURIComponent(transactionId)}/verify`, { headers: { Authorization: `Bearer ${runtime.FLW_SECRET_KEY}` } });
  const result = await response.json() as { status?: string; data?: { status?: string; tx_ref?: string; amount?: number; currency?: string } };
  const db = getDb();
  const [payment] = await db.select().from(payments).where(eq(payments.reference, reference)).limit(1);
  const valid = response.ok && result.status === "success" && result.data?.status === "successful" && result.data.tx_ref === reference && result.data.currency === "XOF" && payment && Number(result.data.amount) >= payment.amountXof;
  if (valid && payment) {
    await db.update(payments).set({ status: "paid", providerTransactionId: transactionId }).where(eq(payments.id, payment.id));
    await db.update(documents).set({ status: "paid" }).where(eq(documents.id, payment.documentId));
  }
  return Response.redirect(new URL(`/pay/${token}?status=${valid ? "success" : "failed"}`, url.origin));
}
