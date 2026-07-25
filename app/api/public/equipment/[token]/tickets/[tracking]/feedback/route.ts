import { and, eq } from "drizzle-orm";
import { getDb } from "../../../../../../../../db";
import {
  auditEvents,
  maintenanceAssets,
  maintenanceWorkOrders,
} from "../../../../../../../../db/schema";

const clean = (value: unknown, max = 500) =>
  String(value ?? "").trim().slice(0, max);

export async function POST(
  request: Request,
  {
    params,
  }: { params: Promise<{ token: string; tracking: string }> },
) {
  const { token, tracking } = await params;
  const payload = (await request.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;
  const rating = Math.round(Number(payload.rating));
  const comment = clean(payload.comment, 1200);
  if (rating < 1 || rating > 5)
    return Response.json({ error: "Choisissez une note de 1 à 5" }, { status: 400 });
  const db = getDb();
  const [asset] = await db
    .select({ id: maintenanceAssets.id })
    .from(maintenanceAssets)
    .where(eq(maintenanceAssets.qrToken, String(token).slice(0, 80)))
    .limit(1);
  if (!asset)
    return Response.json({ error: "Équipement introuvable" }, { status: 404 });
  const [workOrder] = await db
    .select()
    .from(maintenanceWorkOrders)
    .where(
      and(
        eq(maintenanceWorkOrders.assetId, asset.id),
        eq(
          maintenanceWorkOrders.trackingToken,
          String(tracking).slice(0, 100),
        ),
      ),
    )
    .limit(1);
  if (!workOrder)
    return Response.json({ error: "Ticket introuvable" }, { status: 404 });
  if (!["completed", "closed"].includes(workOrder.status))
    return Response.json(
      { error: "L’avis sera disponible une fois l’intervention terminée" },
      { status: 409 },
    );
  if (workOrder.feedbackAt)
    return Response.json({ error: "Un avis a déjà été transmis" }, { status: 409 });
  const feedbackAt = new Date().toISOString();
  await db
    .update(maintenanceWorkOrders)
    .set({ feedbackRating: rating, feedbackComment: comment, feedbackAt })
    .where(eq(maintenanceWorkOrders.id, workOrder.id));
  await db.insert(auditEvents).values({
    entityType: "maintenance_work_order",
    entityId: workOrder.id,
    action: "public_feedback_received",
    actor: workOrder.reporterName || "public",
    metadataJson: JSON.stringify({ rating }),
  });
  return Response.json({ ok: true, rating, comment, feedbackAt });
}
