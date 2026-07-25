import { and, desc, eq } from "drizzle-orm";
import { getDb } from "../../../../../../../../db";
import {
  attachments,
  maintenanceAssets,
  maintenanceWorkOrders,
} from "../../../../../../../../db/schema";
import { getBucket } from "../../../../../../../../lib/storage";

export async function GET(
  _request: Request,
  {
    params,
  }: { params: Promise<{ token: string; tracking: string }> },
) {
  const { token, tracking } = await params;
  const db = getDb();
  const [asset] = await db
    .select({ id: maintenanceAssets.id })
    .from(maintenanceAssets)
    .where(eq(maintenanceAssets.qrToken, String(token).slice(0, 80)))
    .limit(1);
  if (!asset)
    return Response.json({ error: "Équipement introuvable" }, { status: 404 });
  const [workOrder] = await db
    .select({ id: maintenanceWorkOrders.id })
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
  const [photo] = await db
    .select()
    .from(attachments)
    .where(
      and(
        eq(attachments.entityType, "maintenance_work_order"),
        eq(attachments.entityId, workOrder.id),
        eq(attachments.purpose, "image"),
      ),
    )
    .orderBy(desc(attachments.id))
    .limit(1);
  if (!photo)
    return Response.json({ error: "Photo introuvable" }, { status: 404 });
  const object = await getBucket().get(photo.objectKey);
  if (!object)
    return Response.json({ error: "Photo introuvable" }, { status: 404 });
  return new Response(object.body, {
    headers: {
      "Content-Type": photo.contentType,
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(photo.filename)}`,
      "Cache-Control": "private, max-age=300",
    },
  });
}
