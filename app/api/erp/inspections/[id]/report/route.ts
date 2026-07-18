import { buildVgpReport } from "../../../../../../lib/vgp-report";
import { getCrmUser } from "../../../../../crm/auth";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await getCrmUser()))
    return Response.json({ error: "Accès refusé" }, { status: 403 });
  const { id } = await params;
  const report = await buildVgpReport(Number(id), new URL(request.url).origin);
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
