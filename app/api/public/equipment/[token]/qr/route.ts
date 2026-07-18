import { eq } from "drizzle-orm";
import QRCode from "qrcode";
import { getDb } from "../../../../../../db";
import { maintenanceAssets } from "../../../../../../db/schema";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const [asset] = await getDb()
    .select({ id: maintenanceAssets.id })
    .from(maintenanceAssets)
    .where(eq(maintenanceAssets.qrToken, String(token).slice(0, 80)))
    .limit(1);
  if (!asset) return Response.json({ error: "Introuvable" }, { status: 404 });
  const dataUrl = await QRCode.toDataURL(
    `${new URL(request.url).origin}/equipment/${token}`,
    {
      errorCorrectionLevel: "H",
      margin: 1,
      width: 700,
      color: { dark: "#2D2F32", light: "#FFFFFF" },
    },
  );
  const binary = atob(dataUrl.split(",")[1]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Response(bytes, {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
