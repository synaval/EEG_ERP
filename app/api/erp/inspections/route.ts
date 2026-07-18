import { asc, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "../../../../db";
import {
  auditEvents,
  inspectionResponses,
  inspectionRuns,
  inspectionTemplateItems,
  inspectionTemplates,
  interventions,
  maintenanceAssets,
} from "../../../../db/schema";
import { canAccessEntity } from "../../../../lib/entity-access";
import {
  addMonths,
  ensureRegulatorySchedule,
} from "../../../../lib/regulatory-scheduling";
import { getErpSession } from "../../../crm/auth";

const error = (message: string, status = 400) =>
  Response.json({ error: message }, { status });
const clean = (value: unknown, max = 500) =>
  String(value || "")
    .trim()
    .slice(0, max);

const defaults = [
  {
    code: "VGP-LEVAGE",
    name: "VGP · Appareils de levage et manutention",
    category: "vgp_lifting",
    validityMonths: 12,
    items: [
      [
        "ID",
        "Identification",
        "Plaque signalétique, marquage et identification lisibles",
        true,
      ],
      [
        "DOC",
        "Identification",
        "Notice, registre et rapport antérieur disponibles",
        false,
      ],
      [
        "STRUCT",
        "Examen visuel",
        "Structure, châssis, assemblages, soudures et fixations",
        true,
      ],
      [
        "CABLE",
        "Organes de levage",
        "Câbles, chaînes, poulies et tambours",
        true,
      ],
      [
        "HOOK",
        "Organes de levage",
        "Crochets, linguets, accessoires et points d’ancrage",
        true,
      ],
      [
        "CMD",
        "Commandes",
        "Commandes, arrêt d’urgence et retour au neutre",
        true,
      ],
      [
        "LIMIT",
        "Sécurités",
        "Fins de course, limiteurs et dispositifs anticollision",
        true,
      ],
      [
        "BRAKE",
        "Sécurités",
        "Freins, maintien de charge et protection contre la chute",
        true,
      ],
      ["FUNC", "Essais", "Essai de fonctionnement à vide", true],
      ["LOAD", "Essais", "Essai en charge et vérification de stabilité", true],
      [
        "SIGN",
        "Signalisation",
        "Charge maximale, consignes et pictogrammes",
        false,
      ],
      [
        "AREA",
        "Environnement",
        "Zone d’utilisation, accès et protections collectives",
        false,
      ],
    ],
  },
  {
    code: "VGP-PRESSION",
    name: "VGP · Équipements sous pression",
    category: "vgp_pressure",
    validityMonths: 12,
    items: [
      [
        "ID",
        "Identification",
        "Plaque, numéro de série, pression maximale admissible",
        true,
      ],
      [
        "BODY",
        "Examen visuel",
        "Corps, fond, piquages, corrosion, chocs et déformations",
        true,
      ],
      [
        "VALVE",
        "Organes de sécurité",
        "Soupape, pressostat, manomètre et dispositifs de sûreté",
        true,
      ],
      ["LEAK", "Essais", "Absence de fuite et tenue en service", true],
      [
        "PIPE",
        "Raccordements",
        "Tuyauteries, flexibles, vannes et supports",
        true,
      ],
      [
        "DOC",
        "Documentation",
        "Dossier équipement et contrôles antérieurs",
        false,
      ],
    ],
  },
  {
    code: "CTRL-ELEC",
    name: "Contrôle · Installations et équipements électriques",
    category: "electrical",
    validityMonths: 12,
    items: [
      [
        "ID",
        "Identification",
        "Repérage des circuits et caractéristiques",
        false,
      ],
      [
        "EARTH",
        "Protection",
        "Continuité de terre et liaisons équipotentielles",
        true,
      ],
      [
        "RCD",
        "Protection",
        "Dispositifs différentiels et protections surintensité",
        true,
      ],
      [
        "CABLE",
        "Examen visuel",
        "Câbles, prises, enveloppes et indice de protection",
        true,
      ],
      ["TEST", "Essais", "Essais fonctionnels et mesures réglementaires", true],
      [
        "DOC",
        "Documentation",
        "Schémas, consignes et rapport précédent",
        false,
      ],
    ],
  },
] as const;

async function seedTemplates() {
  const db = getDb();
  for (const template of defaults) {
    await db
      .insert(inspectionTemplates)
      .values({
        code: template.code,
        name: template.name,
        category: template.category,
        validityMonths: template.validityMonths,
      })
      .onConflictDoNothing();
    const [saved] = await db
      .select()
      .from(inspectionTemplates)
      .where(eq(inspectionTemplates.code, template.code))
      .limit(1);
    const existing = await db
      .select({ id: inspectionTemplateItems.id })
      .from(inspectionTemplateItems)
      .where(eq(inspectionTemplateItems.templateId, saved.id))
      .limit(1);
    if (!existing.length)
      await db
        .insert(inspectionTemplateItems)
        .values(
          template.items.map((item, index) => ({
            templateId: saved.id,
            code: item[0],
            section: item[1],
            label: item[2],
            critical: item[3],
            required: true,
            sortOrder: index,
          })),
        );
  }
}

export async function GET(request: Request) {
  const session = await getErpSession();
  if (!session) return error("Accès refusé", 403);
  const interventionId = Number(
    new URL(request.url).searchParams.get("interventionId"),
  );
  if (!interventionId) return error("Intervention invalide");
  if (!(await canAccessEntity(session, "intervention", interventionId, "interventions.read")))
    return error("Intervention hors de votre périmètre", 403);
  await seedTemplates();
  const db = getDb();
  const [intervention] = await db
    .select()
    .from(interventions)
    .where(eq(interventions.id, interventionId))
    .limit(1);
  if (!intervention) return error("Intervention introuvable", 404);
  const [templates, items, assets, runs] = await Promise.all([
    db
      .select()
      .from(inspectionTemplates)
      .where(eq(inspectionTemplates.active, true))
      .orderBy(inspectionTemplates.name),
    db
      .select()
      .from(inspectionTemplateItems)
      .orderBy(asc(inspectionTemplateItems.sortOrder)),
    db
      .select()
      .from(maintenanceAssets)
      .where(eq(maintenanceAssets.clientId, intervention.clientId))
      .orderBy(maintenanceAssets.name),
    db
      .select()
      .from(inspectionRuns)
      .where(eq(inspectionRuns.interventionId, interventionId))
      .orderBy(desc(inspectionRuns.id)),
  ]);
  const responses = runs.length
    ? await db
        .select()
        .from(inspectionResponses)
        .where(
          inArray(
            inspectionResponses.runId,
            runs.map((row) => row.id),
          ),
        )
    : [];
  return Response.json({
    intervention,
    templates,
    items,
    assets,
    runs,
    responses,
  });
}

export async function POST(request: Request) {
  const session = await getErpSession();
  const user = session?.user;
  if (!session || !user) return error("Accès refusé", 403);
  const body = (await request.json()) as Record<string, unknown>;
  const action = clean(body.action, 60);
  const db = getDb();
  if (action === "startInspection") {
    const interventionId = Number(body.interventionId),
      assetId = Number(body.assetId),
      templateId = Number(body.templateId),
      inspectorName = clean(body.inspectorName, 160);
    if (!interventionId || !assetId || !templateId || !inspectorName)
      return error(
        "Intervention, équipement, modèle et contrôleur sont obligatoires",
      );
    if (!(await canAccessEntity(session, "intervention", interventionId, "interventions.execute")))
      return error("Exécution de la checklist non autorisée", 403);
    const [[intervention], [asset], [template]] = await Promise.all([
      db
        .select()
        .from(interventions)
        .where(eq(interventions.id, interventionId))
        .limit(1),
      db
        .select()
        .from(maintenanceAssets)
        .where(eq(maintenanceAssets.id, assetId))
        .limit(1),
      db
        .select()
        .from(inspectionTemplates)
        .where(eq(inspectionTemplates.id, templateId))
        .limit(1),
    ]);
    if (!intervention || !asset || !template)
      return error("Données de contrôle introuvables", 404);
    if (asset.clientId !== intervention.clientId)
      return error(
        "Cet équipement ne correspond pas au client de l’intervention",
      );
    const open = await db
      .select()
      .from(inspectionRuns)
      .where(eq(inspectionRuns.interventionId, interventionId));
    if (open.some((run) => run.status === "in_progress"))
      return error("Une checklist est déjà en cours sur cette intervention");
    const [run] = await db
      .insert(inspectionRuns)
      .values({
        interventionId,
        assetId,
        templateId,
        inspectorName,
        startedAt: new Date().toISOString(),
      })
      .returning();
    await db
      .update(interventions)
      .set({
        assetId,
        status:
          intervention.status === "planned" ? "on_site" : intervention.status,
      })
      .where(eq(interventions.id, interventionId));
    await db
      .insert(auditEvents)
      .values({
        entityType: "inspection",
        entityId: run.id,
        action: "started",
        actor: user.email.toLowerCase(),
        metadataJson: JSON.stringify({ interventionId, assetId, templateId }),
      });
    return Response.json({ run }, { status: 201 });
  }
  if (action === "completeInspection") {
    const runId = Number(body.runId);
    const source = Array.isArray(body.responses) ? body.responses : [];
    const [run] = await db
      .select()
      .from(inspectionRuns)
      .where(eq(inspectionRuns.id, runId))
      .limit(1);
    if (!run) return error("Checklist introuvable", 404);
    if (!(await canAccessEntity(session, "intervention", run.interventionId, "interventions.execute")))
      return error("Clôture de la checklist non autorisée", 403);
    if (run.status !== "in_progress")
      return error("Cette checklist est verrouillée", 409);
    const items = await db
      .select()
      .from(inspectionTemplateItems)
      .where(eq(inspectionTemplateItems.templateId, run.templateId))
      .orderBy(inspectionTemplateItems.sortOrder);
    const answers = source
      .map((entry) => {
        const row =
          entry && typeof entry === "object"
            ? (entry as Record<string, unknown>)
            : {};
        return {
          itemId: Number(row.itemId),
          result: ["conform", "nonconform", "na"].includes(String(row.result))
            ? String(row.result)
            : "",
          observation: clean(row.observation, 1000),
        };
      })
      .filter((row) => row.itemId && row.result);
    const byItem = new Map(answers.map((answer) => [answer.itemId, answer]));
    if (items.some((item) => item.required && !byItem.has(item.id)))
      return error(
        "Toutes les vérifications obligatoires doivent être renseignées",
      );
    const normalized = items.map((item) => ({
      itemId: item.id,
      result: byItem.get(item.id)?.result || "na",
      observation: byItem.get(item.id)?.observation || "",
    }));
    const criticalFailure = items.some(
      (item) => item.critical && byItem.get(item.id)?.result === "nonconform",
    );
    const anyFailure = normalized.some(
      (answer) => answer.result === "nonconform",
    );
    const verdict = criticalFailure
      ? "non_compliant"
      : anyFailure
        ? "reservations"
        : "conform";
    const [[template], [asset]] = await Promise.all([
      db
        .select()
        .from(inspectionTemplates)
        .where(eq(inspectionTemplates.id, run.templateId))
        .limit(1),
      db
        .select()
        .from(maintenanceAssets)
        .where(eq(maintenanceAssets.id, run.assetId))
        .limit(1),
    ]);
    if (!asset) return error("Équipement introuvable", 404);
    const completedAt = new Date().toISOString();
    const nextDueDate =
      verdict === "non_compliant"
        ? completedAt
        : addMonths(completedAt, template?.validityMonths || 12);
    const canonical = JSON.stringify({
      runId,
      templateId: run.templateId,
      assetId: run.assetId,
      completedAt,
      verdict,
      responses: normalized,
    });
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(canonical),
    );
    const reportHash = Array.from(new Uint8Array(digest))
      .map((value) => value.toString(16).padStart(2, "0"))
      .join("");
    await db
      .insert(inspectionResponses)
      .values(normalized.map((answer) => ({ runId, ...answer })));
    await db
      .update(inspectionRuns)
      .set({
        status: "completed",
        verdict,
        completedAt,
        nextDueDate,
        reportHash,
      })
      .where(eq(inspectionRuns.id, runId));
    await db
      .update(maintenanceAssets)
      .set({
        lastControlAt: completedAt,
        nextControlAt: nextDueDate,
        complianceStatus: verdict,
      })
      .where(eq(maintenanceAssets.id, run.assetId));
    await db
      .update(interventions)
      .set({
        report: `Contrôle ${template?.name || "réglementaire"} terminé. Verdict : ${verdict}. Échéance : ${nextDueDate.slice(0, 10)}. Empreinte : ${reportHash}.`,
      })
      .where(eq(interventions.id, run.interventionId));
    await db
      .insert(auditEvents)
      .values({
        entityType: "inspection",
        entityId: runId,
        action: "completed_locked",
        actor: user.email.toLowerCase(),
        metadataJson: JSON.stringify({ verdict, nextDueDate, reportHash }),
      });
    const nextIntervention = await ensureRegulatorySchedule(db, asset, {
      actorEmail: user.email,
      nextDueDate,
      validityMonths: template?.validityMonths || asset.controlFrequencyMonths || 12,
      templateId: run.templateId,
      recurrenceKey: `inspection:${runId}`,
      origin: "inspection_completed",
      sourceInspectionRunId: runId,
      verdict,
      currentInterventionId: run.interventionId,
    });
    return Response.json({
      ok: true,
      verdict,
      nextDueDate,
      reportHash,
      nextIntervention,
    });
  }
  return error("Action non prise en charge", 404);
}
