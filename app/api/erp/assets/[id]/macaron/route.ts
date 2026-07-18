import { buildMacaron } from "../../../../../../lib/vgp-report";
import { getCrmUser } from "../../../../../crm/auth";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await getCrmUser()))
    return Response.json({ error: "Accès refusé" }, { status: 403 });
  const { id } = await params;
  const result = await buildMacaron(Number(id), new URL(request.url).origin);
  if (!result)
    return Response.json(
      { error: "Équipement ou QR code introuvable" },
      { status: 404 },
    );
  const body = new Uint8Array(result.bytes.byteLength);
  body.set(result.bytes);
  return new Response(body, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${result.filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
