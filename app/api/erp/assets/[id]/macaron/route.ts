import { buildMacaron } from "../../../../../../lib/vgp-report";
import { canAccessEntity } from "../../../../../../lib/entity-access";
import { getErpSession } from "../../../../../crm/auth";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getErpSession();
  if (!session) return Response.json({ error: "Accès refusé" }, { status: 403 });
  const { id } = await params;
  if (!(await canAccessEntity(session, "asset", Number(id), "maintenance.read")))
    return Response.json({ error: "Équipement hors de votre périmètre" }, { status: 403 });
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
