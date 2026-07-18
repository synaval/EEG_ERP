import { desc, eq } from "drizzle-orm";
import { getDb } from "../../../../db";
import { signatures } from "../../../../db/schema";
import { getBucket } from "../../../../lib/storage";
import { canAccessEntity } from "../../../../lib/entity-access";
import { getErpSession } from "../../../crm/auth";

function decodePng(dataUrl: string) {
  const match = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) return null;
  const binary = atob(match[1]);
  if (binary.length > 2 * 1024 * 1024) return null;
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export async function GET(request: Request) {
  const session = await getErpSession();
  if (!session) return Response.json({ error: "Accès refusé" }, { status: 403 });
  const url = new URL(request.url);
  const entityType = url.searchParams.get("entityType") || "";
  const entityId = Number(url.searchParams.get("entityId"));
  if (!entityType || !entityId) return Response.json({ error: "Cible invalide" }, { status: 400 });
  if (!(await canAccessEntity(session, entityType, entityId, "documents.read"))) return Response.json({ error: "Cible hors de votre périmètre" }, { status: 403 });
  const rows = await getDb().select().from(signatures).where(eq(signatures.entityId, entityId)).orderBy(desc(signatures.id));
  return Response.json({ signatures: rows.filter(row => row.entityType === entityType) });
}

export async function POST(request: Request) {
  const session = await getErpSession();
  const user = session?.user;
  if (!session || !user) return Response.json({ error: "Accès refusé" }, { status: 403 });
  const body = await request.json() as Record<string, unknown>;
  const entityType = String(body.entityType || "").slice(0, 40);
  const entityId = Number(body.entityId);
  const signerName = String(body.signerName || "").trim().slice(0, 160);
  const png = decodePng(String(body.dataUrl || ""));
  if (!entityType || !entityId || !signerName || !png) return Response.json({ error: "Signature incomplète ou invalide" }, { status: 400 });
  if (!(await canAccessEntity(session, entityType, entityId, "interventions.execute"))) return Response.json({ error: "Signature non autorisée" }, { status: 403 });
  const objectKey = `signatures/${entityType}/${entityId}/${crypto.randomUUID()}.png`;
  await getBucket().put(objectKey, png, { httpMetadata: { contentType: "image/png" }, customMetadata: { uploadedBy: user.email } });
  const [row] = await getDb().insert(signatures).values({ entityType, entityId, signerName, signerRole: String(body.signerRole || "client").slice(0, 40), objectKey, latitude: String(body.latitude || "").slice(0, 32), longitude: String(body.longitude || "").slice(0, 32), signedAt: new Date().toISOString() }).returning();
  return Response.json({ signature: row }, { status: 201 });
}
