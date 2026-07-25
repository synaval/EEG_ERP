import { and, desc, eq } from "drizzle-orm";
import { getDb } from "../../../../../../db";
import {
  attachments,
  auditEvents,
  companyMemberships,
  interventions,
  maintenanceAssets,
  maintenanceWorkOrders,
  notifications,
} from "../../../../../../db/schema";
import { getBucket, safeObjectName } from "../../../../../../lib/storage";

const clean = (value: unknown, max = 500) =>
  String(value ?? "").trim().slice(0, max);
const priorities = new Set(["low", "normal", "high", "critical"]);
const allowedImages = new Set(["image/jpeg", "image/png", "image/webp"]);
const now = () => new Date().toISOString();
const reference = (trackingToken: string) =>
  `QR-${new Date().getFullYear()}-${trackingToken.slice(0, 8).toUpperCase()}`;

async function equipment(token: string) {
  const [asset] = await getDb()
    .select()
    .from(maintenanceAssets)
    .where(eq(maintenanceAssets.qrToken, token.slice(0, 80)))
    .limit(1);
  return asset || null;
}

function publicTicket(
  workOrder: typeof maintenanceWorkOrders.$inferSelect,
  hasPhoto: boolean,
) {
  return {
    reference: workOrder.reference,
    title: workOrder.title,
    description: workOrder.description,
    priority: workOrder.priority,
    status: workOrder.status,
    assignedTo: workOrder.assignedTo,
    reporterName: workOrder.reporterName,
    dueDate: workOrder.dueDate,
    reportedAt: workOrder.reportedAt,
    acknowledgedAt: workOrder.acknowledgedAt,
    startedAt: workOrder.startedAt,
    restoredAt: workOrder.restoredAt,
    completedAt: workOrder.completedAt,
    resolution: workOrder.resolution,
    feedbackRating: workOrder.feedbackRating,
    feedbackComment: workOrder.feedbackComment,
    feedbackAt: workOrder.feedbackAt,
    trackingToken: workOrder.trackingToken,
    hasPhoto,
  };
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const tracking = clean(
    new URL(request.url).searchParams.get("tracking"),
    100,
  );
  if (!tracking)
    return Response.json({ error: "Lien de suivi incomplet" }, { status: 400 });
  const asset = await equipment(token);
  if (!asset)
    return Response.json({ error: "Équipement introuvable" }, { status: 404 });
  const [workOrder] = await getDb()
    .select()
    .from(maintenanceWorkOrders)
    .where(
      and(
        eq(maintenanceWorkOrders.assetId, asset.id),
        eq(maintenanceWorkOrders.trackingToken, tracking),
      ),
    )
    .limit(1);
  if (!workOrder)
    return Response.json({ error: "Ticket introuvable" }, { status: 404 });
  const [photo] = await getDb()
    .select({ id: attachments.id })
    .from(attachments)
    .where(
      and(
        eq(attachments.entityType, "maintenance_work_order"),
        eq(attachments.entityId, workOrder.id),
        eq(attachments.purpose, "image"),
      ),
    )
    .orderBy(desc(attachments.id))
    .limit(1);
  return Response.json({ ticket: publicTicket(workOrder, Boolean(photo)) });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const asset = await equipment(token);
  if (!asset || !asset.companyId)
    return Response.json({ error: "Équipement introuvable" }, { status: 404 });
  const form = await request.formData();
  if (clean(form.get("website"), 100))
    return Response.json({ error: "Signalement refusé" }, { status: 400 });
  const title = clean(form.get("title"), 220);
  const description = clean(form.get("description"), 3000);
  const reporterName = clean(form.get("reporterName"), 160);
  const reporterContact = clean(form.get("reporterContact"), 180);
  const priorityValue = clean(form.get("priority"), 20);
  const priority = priorities.has(priorityValue) ? priorityValue : "normal";
  const photo = form.get("photo");
  if (title.length < 4 || description.length < 10 || reporterName.length < 2)
    return Response.json(
      { error: "Objet, description et nom du responsable sont obligatoires" },
      { status: 400 },
    );
  if (
    photo instanceof File &&
    (photo.size > 8 * 1024 * 1024 || !allowedImages.has(photo.type))
  )
    return Response.json(
      { error: "La photo doit être au format JPEG, PNG ou WebP et peser moins de 8 Mo" },
      { status: 415 },
    );

  const db = getDb();
  const timestamp = now();
  const trackingToken =
    crypto.randomUUID().replaceAll("-", "") +
    crypto.randomUUID().replaceAll("-", "");
  const delayDays =
    priority === "critical" ? 0 : priority === "high" ? 1 : priority === "low" ? 7 : 3;
  const dueDate = new Date(Date.now() + delayDays * 86_400_000)
    .toISOString()
    .slice(0, 10);
  const [intervention] = await db
    .insert(interventions)
    .values({
      companyId: asset.companyId,
      clientId: asset.clientId,
      siteId: asset.siteId,
      assetId: asset.id,
      title,
      interventionType: "corrective",
      status: "planned",
      priority,
      technician: "",
      scheduledAt: "",
      scheduleOrigin: "qr_report",
      site: asset.location || asset.functionalLocation,
      report: `Signalement QR par ${reporterName}. ${description}`,
    })
    .returning();
  const [workOrder] = await db
    .insert(maintenanceWorkOrders)
    .values({
      companyId: asset.companyId,
      assetId: asset.id,
      interventionId: intervention.id,
      reference: reference(trackingToken),
      workType: "corrective",
      status: "reported",
      priority,
      title,
      description,
      assignedTo: "",
      source: "public_qr",
      reporterName,
      reporterContact,
      trackingToken,
      dueDate,
      reportedAt: timestamp,
      createdBy: `qr-public:${reporterName}`,
    })
    .returning();

  let hasPhoto = false;
  let photoWarning = "";
  if (photo instanceof File && photo.size > 0) {
    try {
      const objectKey = `maintenance_work_order/${workOrder.id}/${crypto.randomUUID()}-${safeObjectName(photo.name)}`;
      await getBucket().put(objectKey, await photo.arrayBuffer(), {
        httpMetadata: { contentType: photo.type },
        customMetadata: { uploadedBy: reporterName, source: "public_qr" },
      });
      await db.insert(attachments).values({
        entityType: "maintenance_work_order",
        entityId: workOrder.id,
        filename: photo.name.slice(0, 220),
        objectKey,
        contentType: photo.type,
        size: photo.size,
        purpose: "image",
        uploadedBy: `public:${reporterName}`,
      });
      hasPhoto = true;
    } catch {
      photoWarning = "Le ticket a été créé, mais la photo n’a pas pu être jointe.";
    }
  }

  if (["high", "critical"].includes(priority))
    await db
      .update(maintenanceAssets)
      .set({ status: priority === "critical" ? "out_of_service" : "attention" })
      .where(eq(maintenanceAssets.id, asset.id));

  const memberships = await db
    .select({ email: companyMemberships.email })
    .from(companyMemberships)
    .where(
      and(
        eq(companyMemberships.companyId, asset.companyId),
        eq(companyMemberships.status, "active"),
      ),
    );
  const recipients = new Set([
    "nordikperform@gmail.com",
    "exploit.engin@gmail.com",
    ...memberships.map((member) => member.email.toLowerCase()),
  ]);
  if (recipients.size)
    await db.insert(notifications).values(
      [...recipients].map((email) => ({
        companyId: asset.companyId,
        userEmail: email,
        title:
          priority === "critical"
            ? "Signalement QR critique"
            : "Nouveau signalement QR",
        message: `${workOrder.reference} · ${asset.name} · ${title}`,
        type: ["high", "critical"].includes(priority) ? "critical" : "info",
        entityType: "maintenance_work_order",
        entityId: workOrder.id,
      })),
    );
  await db.insert(auditEvents).values({
    entityType: "maintenance_work_order",
    entityId: workOrder.id,
    action: "public_qr_reported",
    actor: reporterName,
    metadataJson: JSON.stringify({
      companyId: asset.companyId,
      assetId: asset.id,
      interventionId: intervention.id,
      priority,
      hasPhoto,
    }),
  });

  const trackingUrl = `${new URL(request.url).origin}/equipment/${token}?ticket=${trackingToken}`;
  return Response.json(
    {
      ticket: publicTicket(workOrder, hasPhoto),
      trackingUrl,
      photoWarning,
    },
    { status: 201 },
  );
}
