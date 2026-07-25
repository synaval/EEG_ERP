import { and, eq } from "drizzle-orm";
import { getDb } from "../db";
import {
  assetActions,
  assetMaintenancePlans,
  assetTypeTemplateLinks,
  auditEvents,
  companyMemberships,
  interventions,
  maintenanceAssets,
  notifications,
} from "../db/schema";

type Db = ReturnType<typeof getDb>;
type Asset = typeof maintenanceAssets.$inferSelect;

const DAY = 86_400_000;

export function addMonths(iso: string, months: number) {
  const date = new Date(iso);
  const targetMonth = date.getUTCMonth() + Math.max(1, months);
  const originalDay = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(targetMonth);
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(originalDay, lastDay));
  return date.toISOString();
}

export function regulatoryScheduleStatus(nextControlAt: string, hasIntervention: boolean, reminderDays = 30) {
  if (!nextControlAt) return "not_scheduled";
  const due = new Date(nextControlAt).getTime();
  if (!Number.isFinite(due)) return "not_scheduled";
  const daysRemaining = Math.ceil((due - Date.now()) / DAY);
  if (daysRemaining < 0) return "overdue";
  if (daysRemaining <= Math.max(1, reminderDays)) return "due_soon";
  return hasIntervention ? "scheduled" : "valid";
}

function scheduleAt(nextDueDate: string) {
  const due = new Date(nextDueDate);
  due.setUTCHours(8, 0, 0, 0);
  const minimum = new Date(Date.now() + 60 * 60 * 1000);
  return (due.getTime() <= Date.now() ? minimum : due).toISOString();
}

async function templateForAsset(db: Db, asset: Asset) {
  if (!asset.assetTypeId) return null;
  const [link] = await db
    .select()
    .from(assetTypeTemplateLinks)
    .where(eq(assetTypeTemplateLinks.assetTypeId, asset.assetTypeId))
    .orderBy(assetTypeTemplateLinks.id)
    .limit(1);
  return link?.templateId || null;
}

async function syncPlan(
  db: Db,
  asset: Asset,
  nextDueDate: string,
  validityMonths: number,
  templateId: number | null,
) {
  const plans = await db
    .select()
    .from(assetMaintenancePlans)
    .where(
      and(
        eq(assetMaintenancePlans.assetId, asset.id),
        eq(assetMaintenancePlans.triggerType, "time"),
        eq(assetMaintenancePlans.active, true),
      ),
    );
  const plan =
    plans.find((row) => templateId && row.templateId === templateId) || plans[0];
  if (plan) {
    await db
      .update(assetMaintenancePlans)
      .set({
        intervalValue: validityMonths,
        intervalUnit: "months",
        nextDueDate,
        ...(templateId ? { templateId } : {}),
      })
      .where(eq(assetMaintenancePlans.id, plan.id));
    return plan.id;
  }
  const [created] = await db
    .insert(assetMaintenancePlans)
    .values({
      assetId: asset.id,
      name: `Contrôle réglementaire · ${asset.name}`,
      triggerType: "time",
      intervalValue: validityMonths,
      intervalUnit: "months",
      nextDueDate,
      templateId,
    })
    .returning();
  return created.id;
}

async function recipients(db: Db, companyId: number | null, actorEmail: string) {
  const emails = new Set([actorEmail.toLowerCase()].filter(Boolean));
  if (companyId) {
    const members = await db
      .select({ email: companyMemberships.email })
      .from(companyMemberships)
      .where(
        and(
          eq(companyMemberships.companyId, companyId),
          eq(companyMemberships.status, "active"),
        ),
      );
    members.forEach((member) => emails.add(member.email.toLowerCase()));
  }
  return [...emails];
}

async function notifySchedule(
  db: Db,
  asset: Asset,
  interventionId: number,
  recurrenceKey: string,
  nextDueDate: string,
  priority: string,
  actorEmail: string,
) {
  const emails = await recipients(db, asset.companyId, actorEmail);
  for (const email of emails) {
    await db
      .insert(notifications)
      .values({
        companyId: asset.companyId,
        userEmail: email,
        title:
          priority === "critical"
            ? "Recontrôle réglementaire urgent"
            : "Prochain contrôle reprogrammé",
        message: `${asset.name} · ${nextDueDate.slice(0, 10)} · intervention #${interventionId}`,
        type: priority === "critical" ? "critical" : "maintenance",
        entityType: "intervention",
        entityId: interventionId,
        dedupeKey: `${recurrenceKey}:${email}`,
      })
      .onConflictDoNothing();
  }
}

type ScheduleOptions = {
  actorEmail: string;
  nextDueDate: string;
  validityMonths: number;
  templateId?: number | null;
  recurrenceKey: string;
  origin: "initial_setup" | "inspection_completed" | "manual_sync";
  sourceInspectionRunId?: number | null;
  verdict?: string;
  currentInterventionId?: number | null;
};

export async function ensureRegulatorySchedule(
  db: Db,
  asset: Asset,
  options: ScheduleOptions,
) {
  if (!asset.autoReschedule) return null;
  const nextDueDate = new Date(options.nextDueDate).toISOString();
  const templateId = options.templateId || (await templateForAsset(db, asset));
  const validityMonths = Math.max(1, options.validityMonths || asset.controlFrequencyMonths || 12);
  const priority = options.verdict === "non_compliant" ? "critical" : "normal";

  await db
    .update(maintenanceAssets)
    .set({
      regulatoryRequired: true,
      nextControlAt: nextDueDate,
      controlFrequencyMonths: validityMonths,
    })
    .where(eq(maintenanceAssets.id, asset.id));
  await syncPlan(db, asset, nextDueDate, validityMonths, templateId);

  let [scheduled] = await db
    .select()
    .from(interventions)
    .where(eq(interventions.recurrenceKey, options.recurrenceKey))
    .limit(1);
  if (!scheduled) {
    [scheduled] = await db
      .insert(interventions)
      .values({
        companyId: asset.companyId,
        clientId: asset.clientId,
        siteId: asset.siteId,
        assetId: asset.id,
        title:
          priority === "critical"
            ? `Recontrôle réglementaire urgent · ${asset.name}`
            : `Contrôle réglementaire · ${asset.name}`,
        interventionType: "vgp",
        status: "planned",
        priority,
        scheduledAt: scheduleAt(nextDueDate),
        controlDueAt: nextDueDate,
        autoScheduled: true,
        scheduleOrigin: options.origin,
        recurrenceKey: options.recurrenceKey,
        sourceInspectionRunId: options.sourceInspectionRunId || null,
        site: asset.location,
        report: "Intervention générée automatiquement par l’échéancier réglementaire EEG.",
      })
      .returning();
  }

  const [existingAction] = await db
    .select()
    .from(assetActions)
    .where(
      and(
        eq(assetActions.assetId, asset.id),
        eq(assetActions.sourceType, "regulatory_schedule"),
        eq(assetActions.sourceId, scheduled.id),
      ),
    )
    .limit(1);
  if (!existingAction) {
    await db.insert(assetActions).values({
      assetId: asset.id,
      actionType: "inspection",
      title: priority === "critical" ? "Recontrôle urgent programmé" : "Contrôle réglementaire programmé",
      description: scheduled.title,
      status: "open",
      priority,
      dueDate: nextDueDate.slice(0, 10),
      sourceType: "regulatory_schedule",
      sourceId: scheduled.id,
    });
  }
  if (options.currentInterventionId) {
    await db
      .update(assetActions)
      .set({ status: "completed", completedAt: new Date().toISOString() })
      .where(
        and(
          eq(assetActions.assetId, asset.id),
          eq(assetActions.sourceType, "regulatory_schedule"),
          eq(assetActions.sourceId, options.currentInterventionId),
        ),
      );
  }
  await notifySchedule(
    db,
    asset,
    scheduled.id,
    options.recurrenceKey,
    nextDueDate,
    priority,
    options.actorEmail,
  );
  await db.insert(auditEvents).values({
    entityType: "asset",
    entityId: asset.id,
    action: "regulatory_control_auto_scheduled",
    actor: options.actorEmail.toLowerCase(),
    metadataJson: JSON.stringify({
      interventionId: scheduled.id,
      nextDueDate,
      templateId,
      origin: options.origin,
      recurrenceKey: options.recurrenceKey,
    }),
  });
  return scheduled;
}

export async function initializeRegulatoryAsset(
  db: Db,
  asset: Asset,
  actorEmail: string,
  requestedDueDate = "",
) {
  if (!asset.regulatoryRequired || !asset.autoReschedule) return null;
  const nextDueDate =
    requestedDueDate || asset.nextControlAt || asset.nextMaintenance || new Date().toISOString();
  const recurrenceKey = `asset:${asset.id}:${nextDueDate.slice(0, 10)}`;
  const previous = await db
    .select()
    .from(interventions)
    .where(
      and(
        eq(interventions.assetId, asset.id),
        eq(interventions.autoScheduled, true),
      ),
    );
  for (const row of previous.filter((entry) =>
    entry.recurrenceKey !== recurrenceKey &&
    entry.scheduleOrigin === "initial_setup" &&
    !["completed", "cancelled"].includes(entry.status)
  )) {
    await db.update(interventions).set({ status: "cancelled" }).where(eq(interventions.id, row.id));
    await db
      .update(assetActions)
      .set({ status: "completed", completedAt: new Date().toISOString() })
      .where(
        and(
          eq(assetActions.sourceType, "regulatory_schedule"),
          eq(assetActions.sourceId, row.id),
        ),
      );
  }
  return ensureRegulatorySchedule(db, asset, {
    actorEmail,
    nextDueDate,
    validityMonths: asset.controlFrequencyMonths || 12,
    recurrenceKey,
    origin: "initial_setup",
  });
}
