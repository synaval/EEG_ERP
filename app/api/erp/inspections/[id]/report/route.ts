import { buildVgpReport } from "../../../../../../lib/vgp-report";
import { eq } from "drizzle-orm";
import { getDb } from "../../../../../../db";
import { inspectionRuns } from "../../../../../../db/schema";
import { canAccessEntity } from "../../../../../../lib/entity-access";
import { getErpSession } from "../../../../../crm/auth";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getErpSession();
  if (!session) return Response.json({ error: "Accès refusé" }, { status: 403 });
  const { id } = await params;
  const runId = Number(id);
  const [run] = await getDb().select({ interventionId: inspectionRuns.interventionId }).from(inspectionRuns).where(eq(inspectionRuns.id, runId)).limit(1);
  if (!run || !(await canAccessEntity(session, "intervention", run.interventionId, "interventions.read")))
    return Response.json({ error: "Rapport hors de votre périmètre" }, { status: 403 });
  const report = await buildVgpReport(runId, new URL(request.url).origin);
  if (!report)
    return Response.json({ error: "Rapport introuvable" }, { status: 404 });
  const body = new Uint8Array(report.bytes.byteLength);
  body.set(report.bytes);
  return new Response(body, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${report.filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
