import { and, desc, eq } from "drizzle-orm";
import { getDb } from "../../../../db";
import { attachments } from "../../../../db/schema";
import { getBucket, safeObjectName } from "../../../../lib/storage";
import { getCrmUser } from "../../../crm/auth";

const entityTypes = new Set(["client", "document", "project", "intervention", "asset", "ticket", "hse"]);
const allowedTypes = new Set([
  "application/pdf", "image/jpeg", "image/png", "image/webp",
  "text/plain", "text/csv", "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
]);

export async function GET(request: Request) {
  if (!(await getCrmUser())) return Response.json({ error: "Accès refusé" }, { status: 403 });
  const url = new URL(request.url);
  const entityType = url.searchParams.get("entityType") || "";
  const entityId = Number(url.searchParams.get("entityId"));
  if (!entityTypes.has(entityType) || !entityId) return Response.json({ error: "Cible invalide" }, { status: 400 });
  const rows = await getDb().select().from(attachments).where(and(eq(attachments.entityType, entityType), eq(attachments.entityId, entityId))).orderBy(desc(attachments.id));
  return Response.json({ attachments: rows.map(row => ({ ...row, url: `/api/erp/files/${row.id}` })) });
}

export async function POST(request: Request) {
  const user = await getCrmUser();
  if (!user) return Response.json({ error: "Accès refusé" }, { status: 403 });
  const form = await request.formData();
  const entityType = String(form.get("entityType") || "");
  const entityId = Number(form.get("entityId"));
  const file = form.get("file");
  if (!entityTypes.has(entityType) || !entityId || !(file instanceof File)) return Response.json({ error: "Fichier ou cible invalide" }, { status: 400 });
  if (file.size <= 0 || file.size > 15 * 1024 * 1024) return Response.json({ error: "Le fichier doit peser moins de 15 Mo" }, { status: 413 });
  if (!allowedTypes.has(file.type)) return Response.json({ error: "Format de fichier non autorisé" }, { status: 415 });
  const objectKey = `${entityType}/${entityId}/${crypto.randomUUID()}-${safeObjectName(file.name)}`;
  await getBucket().put(objectKey, await file.arrayBuffer(), { httpMetadata: { contentType: file.type }, customMetadata: { uploadedBy: user.email } });
  const [row] = await getDb().insert(attachments).values({ entityType, entityId, filename: file.name.slice(0, 220), objectKey, contentType: file.type, size: file.size, uploadedBy: user.email }).returning();
  return Response.json({ attachment: { ...row, url: `/api/erp/files/${row.id}` } }, { status: 201 });
}
