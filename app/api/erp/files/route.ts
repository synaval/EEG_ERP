import { and, desc, eq } from "drizzle-orm";
import { getDb } from "../../../../db";
import { attachments } from "../../../../db/schema";
import { getBucket, safeObjectName } from "../../../../lib/storage";
import { canAccessEntity } from "../../../../lib/entity-access";
import { getErpSession } from "../../../crm/auth";

const entityTypes = new Set(["company", "client", "document", "project", "intervention", "asset", "ticket", "hse", "department", "process", "maintenance_work_order", "procurement_evidence"]);
const allowedTypes = new Set([
  "application/pdf", "image/jpeg", "image/png", "image/webp",
  "text/plain", "text/csv", "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
]);

export async function GET(request: Request) {
  const session = await getErpSession();
  if (!session) return Response.json({ error: "Accès refusé" }, { status: 403 });
  const url = new URL(request.url);
  const entityType = url.searchParams.get("entityType") || "";
  const entityId = Number(url.searchParams.get("entityId"));
  const purpose = url.searchParams.get("purpose") || "";
  if (!entityTypes.has(entityType) || !entityId) return Response.json({ error: "Cible invalide" }, { status: 400 });
  if (!(await canAccessEntity(session, entityType, entityId, "documents.read"))) return Response.json({ error: "Dossier hors de votre périmètre" }, { status: 403 });
  const rows = await getDb().select().from(attachments).where(and(eq(attachments.entityType, entityType), eq(attachments.entityId, entityId), ...(purpose ? [eq(attachments.purpose, purpose)] : []))).orderBy(desc(attachments.id));
  return Response.json({ attachments: rows.map(row => ({ ...row, url: `/api/erp/files/${row.id}` })) });
}

export async function POST(request: Request) {
  const session = await getErpSession();
  const user = session?.user;
  if (!session || !user) return Response.json({ error: "Accès refusé" }, { status: 403 });
  const form = await request.formData();
  const entityType = String(form.get("entityType") || "");
  const entityId = Number(form.get("entityId"));
  const purpose = String(form.get("purpose") || "document");
  const file = form.get("file");
  if (!entityTypes.has(entityType) || !entityId || !(file instanceof File)) return Response.json({ error: "Fichier ou cible invalide" }, { status: 400 });
  if (!(await canAccessEntity(session, entityType, entityId, "documents.write"))) return Response.json({ error: "Dépôt non autorisé" }, { status: 403 });
  if (file.size <= 0 || file.size > 15 * 1024 * 1024) return Response.json({ error: "Le fichier doit peser moins de 15 Mo" }, { status: 413 });
  if (!allowedTypes.has(file.type)) return Response.json({ error: "Format de fichier non autorisé" }, { status: 415 });
  const objectKey = `${entityType}/${entityId}/${crypto.randomUUID()}-${safeObjectName(file.name)}`;
  await getBucket().put(objectKey, await file.arrayBuffer(), { httpMetadata: { contentType: file.type }, customMetadata: { uploadedBy: user.email } });
  const safePurpose = ["document", "image", "evidence"].includes(purpose) ? purpose : "document";
  const [row] = await getDb().insert(attachments).values({ entityType, entityId, filename: file.name.slice(0, 220), objectKey, contentType: file.type, size: file.size, purpose: safePurpose, uploadedBy: user.email }).returning();
  return Response.json({ attachment: { ...row, url: `/api/erp/files/${row.id}` } }, { status: 201 });
}
