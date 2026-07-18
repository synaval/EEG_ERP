import { eq } from "drizzle-orm";
import { getDb } from "../../../../../db";
import { attachments } from "../../../../../db/schema";
import { getBucket } from "../../../../../lib/storage";
import { canAccessEntity } from "../../../../../lib/entity-access";
import { getErpSession } from "../../../../crm/auth";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getErpSession();
  if (!session) return Response.json({ error: "Accès refusé" }, { status: 403 });
  const { id } = await params;
  const [meta] = await getDb().select().from(attachments).where(eq(attachments.id, Number(id))).limit(1);
  if (!meta) return Response.json({ error: "Fichier introuvable" }, { status: 404 });
  if (!(await canAccessEntity(session, meta.entityType, meta.entityId, "documents.read"))) return Response.json({ error: "Fichier hors de votre périmètre" }, { status: 403 });
  const object = await getBucket().get(meta.objectKey);
  if (!object) return Response.json({ error: "Objet introuvable" }, { status: 404 });
  return new Response(object.body, { headers: { "Content-Type": meta.contentType, "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(meta.filename)}`, "Cache-Control": "private, max-age=300" } });
}
