import { desc, eq } from "drizzle-orm";
import { getDb } from "../../../../../../db";
import { inspectionRuns, maintenanceAssets } from "../../../../../../db/schema";
import { buildVgpReport } from "../../../../../../lib/vgp-report";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const db = getDb();
  const [asset] = await db
    .select()
    .from(maintenanceAssets)
    .where(eq(maintenanceAssets.qrToken, String(token).slice(0, 80)))
    .limit(1);
  if (!asset)
    return Response.json({ error: "Équipement introuvable" }, { status: 404 });
  const [run] = await db
    .select()
    .from(inspectionRuns)
    .where(eq(inspectionRuns.assetId, asset.id))
    .orderBy(desc(inspectionRuns.id))
    .limit(1);
  if (!run || run.status !== "completed")
    return Response.json({ error: "Aucun rapport validé" }, { status: 404 });
  const report = await buildVgpReport(run.id, new URL(request.url).origin);
  if (!report)
    return Response.json({ error: "Rapport introuvable" }, { status: 404 });
  const body = new Uint8Array(report.bytes.byteLength);
  body.set(report.bytes);
  return new Response(body, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${report.filename}"`,
      "Cache-Control": "public, max-age=300",
    },
  });
}
