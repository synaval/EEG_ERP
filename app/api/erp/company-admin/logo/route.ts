import { eq } from "drizzle-orm";
import { getDb } from "../../../../../db";
import { auditEvents, companies } from "../../../../../db/schema";
import { getBucket, safeObjectName } from "../../../../../lib/storage";
import { canAccessCompany, getErpSession } from "../../../../crm/auth";

const imageTypes = new Set(["image/png", "image/jpeg", "image/webp"]);
const error = (message: string, status = 400) =>
  Response.json({ error: message }, { status });

export async function GET(request: Request) {
  const companyId = Number(new URL(request.url).searchParams.get("companyId"));
  const session = await getErpSession();
  if (!session || !companyId || !canAccessCompany(session, companyId, "company.identity.read"))
    return error("Accès refusé", 403);
  const [company] = await getDb().select().from(companies).where(eq(companies.id, companyId)).limit(1);
  if (!company?.logoObjectKey) return error("Logo non renseigné", 404);
  const object = await getBucket().get(company.logoObjectKey);
  if (!object) return error("Logo introuvable", 404);
  return new Response(object.body, {
    headers: {
      "Content-Type": company.logoContentType || "image/png",
      "Cache-Control": "private, max-age=300",
    },
  });
}

export async function POST(request: Request) {
  const session = await getErpSession();
  if (!session) return error("Accès refusé", 403);
  const form = await request.formData();
  const companyId = Number(form.get("companyId"));
  const file = form.get("file");
  if (!companyId || !canAccessCompany(session, companyId, "company.identity.write"))
    return error("Vous ne pouvez pas modifier ce logo", 403);
  if (!(file instanceof File) || !imageTypes.has(file.type))
    return error("Utilisez une image PNG, JPEG ou WebP", 415);
  if (file.size <= 0 || file.size > 3 * 1024 * 1024)
    return error("Le logo doit peser moins de 3 Mo", 413);
  const objectKey = `company/${companyId}/logo/${crypto.randomUUID()}-${safeObjectName(file.name)}`;
  await getBucket().put(objectKey, await file.arrayBuffer(), {
    httpMetadata: { contentType: file.type },
    customMetadata: { uploadedBy: session.user.email.toLowerCase() },
  });
  await getDb().update(companies).set({ logoObjectKey: objectKey, logoContentType: file.type }).where(eq(companies.id, companyId));
  await getDb().insert(auditEvents).values({
    entityType: "company",
    entityId: companyId,
    action: "logo_updated",
    actor: session.user.email.toLowerCase(),
    metadataJson: JSON.stringify({ filename: file.name, contentType: file.type, size: file.size }),
  });
  return Response.json({ ok: true, logoUrl: `/api/erp/company-admin/logo?companyId=${companyId}` });
}
