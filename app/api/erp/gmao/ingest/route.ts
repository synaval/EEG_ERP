import { and, eq } from "drizzle-orm";
import { getDb } from "../../../../../db";
import {
  companyMemberships,
  iotDevices,
  iotReadings,
  maintenanceAssets,
  notifications,
} from "../../../../../db/schema";

const error = (message: string, status = 400) =>
  Response.json({ error: message }, { status });
const clean = (value: unknown, max = 200) =>
  String(value || "").trim().slice(0, max);

async function sha256(value: string) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(bytes))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function POST(request: Request) {
  const body = (await request.json()) as Record<string, unknown>;
  const code = clean(body.deviceCode, 80);
  const token = clean(
    request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ||
      body.token,
    200,
  );
  const value = clean(body.value, 60);
  if (!code || !token || !value || !Number.isFinite(Number(value)))
    return error("Code, jeton et valeur numérique obligatoires", 401);
  const db = getDb();
  const [device] = await db
    .select()
    .from(iotDevices)
    .where(and(eq(iotDevices.code, code), eq(iotDevices.status, "active")))
    .limit(1);
  if (!device || (await sha256(token)) !== device.secretHash)
    return error("Capteur non autorisé", 403);
  const capturedAt = clean(body.capturedAt, 40) || new Date().toISOString();
  const [row] = await db
    .insert(iotReadings)
    .values({
      deviceId: device.id,
      assetId: device.assetId,
      metric: device.metric,
      value,
      unit: device.unit,
      source: "device",
      capturedAt,
    })
    .returning();
  await db
    .update(iotDevices)
    .set({ lastSeenAt: capturedAt })
    .where(eq(iotDevices.id, device.id));
  const numeric = Number(value);
  const min = Number(device.thresholdMin);
  const max = Number(device.thresholdMax);
  const breached =
    (device.thresholdMin !== "" && Number.isFinite(min) && numeric < min) ||
    (device.thresholdMax !== "" && Number.isFinite(max) && numeric > max);
  if (breached) {
    const [asset, members] = await Promise.all([
      db
        .select({ name: maintenanceAssets.name })
        .from(maintenanceAssets)
        .where(eq(maintenanceAssets.id, device.assetId))
        .limit(1),
      db
        .select({ email: companyMemberships.email })
        .from(companyMemberships)
        .where(
          and(
            eq(companyMemberships.companyId, device.companyId),
            eq(companyMemberships.status, "active"),
          ),
        ),
    ]);
    const recipients = new Set([
      "exploit.engin@gmail.com",
      ...members.map((member) => member.email.toLowerCase()),
    ]);
    for (const email of recipients) {
      await db
        .insert(notifications)
        .values({
          companyId: device.companyId,
          userEmail: email,
          title: `Alerte capteur · ${device.metric}`,
          message: `${asset[0]?.name || device.name} · ${value} ${device.unit}`,
          type: "critical",
          entityType: "iot_device",
          entityId: device.id,
          dedupeKey: `iot:${device.id}:${capturedAt}:${email}`,
        })
        .onConflictDoNothing();
    }
  }
  return Response.json({ accepted: true, readingId: row.id, alert: breached });
}
