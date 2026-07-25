import { desc, eq } from "drizzle-orm";
import { getDb } from "../../../../db";
import { interventions, locationEvents, notifications } from "../../../../db/schema";
import { canAccessEntity } from "../../../../lib/entity-access";
import { getErpSession } from "../../../crm/auth";

export async function GET(request: Request) {
  const session = await getErpSession();
  if (!session) return Response.json({ error: "Accès refusé" }, { status: 403 });
  const interventionId = Number(new URL(request.url).searchParams.get("interventionId"));
  if (!interventionId) return Response.json({ error: "Intervention invalide" }, { status: 400 });
  if (!(await canAccessEntity(session, "intervention", interventionId, "interventions.read"))) return Response.json({ error: "Intervention hors de votre périmètre" }, { status: 403 });
  const rows = await getDb().select().from(locationEvents).where(eq(locationEvents.interventionId, interventionId)).orderBy(desc(locationEvents.id));
  return Response.json({ locations: rows });
}

export async function POST(request: Request) {
  const session = await getErpSession();
  const user = session?.user;
  if (!session || !user) return Response.json({ error: "Accès refusé" }, { status: 403 });
  const body = await request.json() as Record<string, unknown>;
  const interventionId = Number(body.interventionId);
  const latitude = Number(body.latitude);
  const longitude = Number(body.longitude);
  const eventType = ["arrival", "departure", "checkpoint"].includes(String(body.eventType)) ? String(body.eventType) : "arrival";
  if (!interventionId || !Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) return Response.json({ error: "Coordonnées GPS invalides" }, { status: 400 });
  if (!(await canAccessEntity(session, "intervention", interventionId, "interventions.execute"))) return Response.json({ error: "Pointage GPS non autorisé" }, { status: 403 });
  const db = getDb();
  const [row] = await db.insert(locationEvents).values({ interventionId, employeeId: Number(body.employeeId) || null, eventType, latitude: latitude.toFixed(7), longitude: longitude.toFixed(7), accuracy: Math.max(0, Math.round(Number(body.accuracy) || 0)), note: String(body.note || "").slice(0, 300), capturedAt: new Date().toISOString() }).returning();
  if (eventType === "arrival") await db.update(interventions).set({ status: "on_site" }).where(eq(interventions.id, interventionId));
  if (eventType === "departure") await db.update(interventions).set({ status: "completed" }).where(eq(interventions.id, interventionId));
  const [intervention] = await db
    .select({ companyId: interventions.companyId })
    .from(interventions)
    .where(eq(interventions.id, interventionId))
    .limit(1);
  await db.insert(notifications).values({ companyId: intervention?.companyId || null, userEmail: user.email.toLowerCase(), title: eventType === "arrival" ? "Arrivée terrain confirmée" : "Point GPS enregistré", message: `Intervention #${interventionId} · précision ${row.accuracy} m`, type: "field", entityType: "intervention", entityId: interventionId });
  return Response.json({ location: row }, { status: 201 });
}
