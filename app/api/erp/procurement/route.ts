import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "../../../../db";
import {
  attachments,
  auditEvents,
  procurementBids,
  procurementConsultations,
  procurementCriteria,
  procurementEvaluations,
  procurementEvaluationScores,
  procurementEvidenceRecords,
  procurementPolicies,
  purchaseOrders,
  supplierConformityChecks,
  supplierPerformanceReviews,
  supplierRequirementCommunications,
  supplierRiskAssessments,
  suppliers,
} from "../../../../db/schema";
import {
  canAccessCompany,
  getErpSession,
  resolveTenantScope,
  type ErpSession,
} from "../../../crm/auth";

const error = (message: string, status = 400) =>
  Response.json({ error: message }, { status });
const clean = (value: unknown, max = 1_000) =>
  String(value ?? "").trim().slice(0, max);
const integer = (value: unknown) => Math.max(0, Math.round(Number(value) || 0));
const score = (value: unknown) => Math.min(100, integer(value));
const rating = (value: unknown) => Math.max(1, Math.min(5, integer(value) || 1));
const oneOf = (value: unknown, values: string[], fallback: string) =>
  values.includes(String(value)) ? String(value) : fallback;
const now = () => new Date().toISOString();
const reference = (prefix: string) =>
  `${prefix}-${new Date().getFullYear()}-${String(Date.now()).slice(-7)}`;

function hasPermission(
  session: ErpSession,
  companyId: number,
  permission: string,
  legacy?: string,
) {
  return (
    canAccessCompany(session, companyId, permission) ||
    Boolean(legacy && canAccessCompany(session, companyId, legacy))
  );
}

async function audit(
  companyId: number,
  action: string,
  actor: string,
  metadata: Record<string, unknown>,
) {
  await getDb().insert(auditEvents).values({
    entityType: "company",
    entityId: companyId,
    action,
    actor,
    metadataJson: JSON.stringify(metadata),
  });
}

type CriterionDraft = {
  category: string;
  label: string;
  description: string;
  weight: number;
};

function parseCriteria(value: unknown, defaults: string[]): CriterionDraft[] {
  const rows = clean(value, 4_000)
    .split(/\r?\n/)
    .map((entry) => entry.trim())
    .filter(Boolean);
  const source = rows.length ? rows : defaults;
  const parsed = source.map((entry) => {
    const [criterionText, weightText, ...description] = entry
      .split("|")
      .map((part) => part.trim());
    const [categoryText, ...labelParts] = criterionText.split(">");
    const hasCategory = labelParts.length > 0;
    return {
      category: hasCategory
        ? clean(categoryText, 180)
        : "Critères techniques",
      label: clean(
        hasCategory ? labelParts.join(">").trim() : categoryText,
        180,
      ),
      description: clean(description.join(" — "), 400),
      weight: Math.min(100, integer(weightText)),
    };
  });
  const explicitTotal = parsed.reduce((sum, item) => sum + item.weight, 0);
  if (!explicitTotal) {
    const base = Math.floor(100 / parsed.length);
    return parsed.map((item, index) => ({
      ...item,
      weight: index === parsed.length - 1 ? 100 - base * index : base,
    }));
  }
  return parsed;
}

async function refreshRanking(
  db: ReturnType<typeof getDb>,
  companyId: number,
  consultationId: number,
) {
  const [consultation] = await db
    .select()
    .from(procurementConsultations)
    .where(
      and(
        eq(procurementConsultations.id, consultationId),
        eq(procurementConsultations.companyId, companyId),
      ),
    )
    .limit(1);
  if (!consultation) return;
  const bidRows = await db
    .select()
    .from(procurementBids)
    .where(eq(procurementBids.consultationId, consultationId));
  const evaluationRows = await db
    .select()
    .from(procurementEvaluations)
    .where(eq(procurementEvaluations.consultationId, consultationId));
  const summaries = bidRows.map((bid) => {
    const evaluations = evaluationRows.filter(
      (evaluation) => evaluation.bidId === bid.id,
    );
    return {
      bid,
      evaluationCount: evaluations.length,
      technicalAverage: evaluations.length
        ? Math.round(
            (evaluations.reduce(
              (sum, evaluation) => sum + evaluation.technicalScore,
              0,
            ) /
              evaluations.length) *
              100,
          ) / 100
        : 0,
    };
  });
  const maxTechnical = Math.max(
    0,
    ...summaries.map((entry) => entry.technicalAverage),
  );
  const positiveAmounts = bidRows
    .map((bid) => bid.amountXof)
    .filter((amount) => amount > 0);
  const lowestAmount = positiveAmounts.length
    ? Math.min(...positiveAmounts)
    : 0;
  await Promise.all(
    summaries.map(({ bid, evaluationCount, technicalAverage }) => {
      const technicalNormalized = maxTechnical
        ? Math.round((technicalAverage / maxTechnical) * 10_000) / 100
        : 0;
      const financialNormalized =
        lowestAmount && bid.amountXof
          ? Math.round((lowestAmount / bid.amountXof) * 10_000) / 100
          : 0;
      const weightedScore = evaluationCount
        ? Math.round(
            (technicalNormalized * consultation.technicalWeight +
              financialNormalized * consultation.financialWeight) *
              100,
          ) / 10_000
        : 0;
      return db
        .update(procurementBids)
        .set({
          status: evaluationCount ? "evaluating" : bid.status,
          technicalAverage,
          financialAverage: financialNormalized,
          weightedScore,
          evaluationCount,
        })
        .where(eq(procurementBids.id, bid.id));
    }),
  );
}

export async function GET(request: Request) {
  const session = await getErpSession();
  if (!session) return error("Accès refusé", 403);
  const url = new URL(request.url);
  const scope = resolveTenantScope(
    session,
    Number(url.searchParams.get("tenantId")) || null,
  );
  if (!scope.valid) return error("Tenant hors de votre périmètre", 403);
  const companyId = scope.activeCompanyId;
  if (
    companyId &&
    !hasPermission(session, companyId, "purchases.read", "maintenance.read")
  ) {
    return error("Vous ne disposez pas de l’accès Achats", 403);
  }
  const db = getDb();
  const scoped = <T extends { companyId: unknown }>(column: T["companyId"]) =>
    companyId ? eq(column as never, companyId) : undefined;
  const [
    policyRows,
    supplierRows,
    purchaseRows,
    consultationRows,
    criterionRows,
    bidRows,
    evaluationRows,
    scoreRows,
    riskRows,
    reviewRows,
    checkRows,
    communicationRows,
    evidenceRows,
  ] = await Promise.all([
    db.select().from(procurementPolicies).where(scoped(procurementPolicies.companyId)),
    db.select().from(suppliers).where(scoped(suppliers.companyId)).orderBy(suppliers.name),
    db.select().from(purchaseOrders).where(scoped(purchaseOrders.companyId)).orderBy(desc(purchaseOrders.id)),
    db.select().from(procurementConsultations).where(scoped(procurementConsultations.companyId)).orderBy(desc(procurementConsultations.id)),
    db.select().from(procurementCriteria).where(scoped(procurementCriteria.companyId)).orderBy(procurementCriteria.consultationId, procurementCriteria.sortOrder),
    db.select().from(procurementBids).where(scoped(procurementBids.companyId)).orderBy(desc(procurementBids.weightedScore)),
    db.select().from(procurementEvaluations).where(scoped(procurementEvaluations.companyId)).orderBy(desc(procurementEvaluations.id)),
    db.select().from(procurementEvaluationScores).where(scoped(procurementEvaluationScores.companyId)),
    db.select().from(supplierRiskAssessments).where(scoped(supplierRiskAssessments.companyId)).orderBy(desc(supplierRiskAssessments.id)),
    db.select().from(supplierPerformanceReviews).where(scoped(supplierPerformanceReviews.companyId)).orderBy(desc(supplierPerformanceReviews.id)),
    db.select().from(supplierConformityChecks).where(scoped(supplierConformityChecks.companyId)).orderBy(desc(supplierConformityChecks.id)),
    db.select().from(supplierRequirementCommunications).where(scoped(supplierRequirementCommunications.companyId)).orderBy(desc(supplierRequirementCommunications.id)),
    db.select().from(procurementEvidenceRecords).where(scoped(procurementEvidenceRecords.companyId)).orderBy(desc(procurementEvidenceRecords.id)),
  ]);
  const evidenceIds = evidenceRows.map((row) => row.id);
  const evidenceFiles = evidenceIds.length
    ? await db
        .select()
        .from(attachments)
        .where(
          and(
            eq(attachments.entityType, "procurement_evidence"),
            inArray(attachments.entityId, evidenceIds),
          ),
        )
        .orderBy(desc(attachments.id))
    : [];
  return Response.json({
    mode: scope.mode,
    activeCompanyId: companyId,
    policy:
      companyId
        ? policyRows[0] ?? {
            companyId,
            highValueThresholdXof: 0,
            defaultTechnicalWeight: 70,
            defaultFinancialWeight: 30,
            lowEvaluatorCount: 2,
            highEvaluatorCount: 3,
            reviewPeriodMonths: 12,
          }
        : null,
    policies: policyRows,
    suppliers: supplierRows,
    purchaseOrders: purchaseRows,
    consultations: consultationRows,
    criteria: criterionRows,
    bids: bidRows,
    evaluations: evaluationRows,
    evaluationScores: scoreRows,
    risks: riskRows,
    reviews: reviewRows,
    checks: checkRows,
    communications: communicationRows,
    evidence: evidenceRows,
    evidenceFiles: evidenceFiles.map((row) => ({
      ...row,
      url: `/api/erp/files/${row.id}`,
    })),
  });
}

export async function POST(request: Request) {
  const session = await getErpSession();
  if (!session) return error("Accès refusé", 403);
  const payload = (await request.json()) as Record<string, unknown>;
  const companyId = Number(payload.tenantScopeId);
  const scope = resolveTenantScope(session, companyId || null);
  if (!companyId || !scope.valid || scope.activeCompanyId !== companyId) {
    return error("Sélectionnez un tenant autorisé pour cette opération", 403);
  }
  const action = clean(payload.action, 80);
  const evaluateActions = new Set(["scoreBid", "reviewSupplier"]);
  const approveActions = new Set([
    "savePolicy",
    "awardBid",
    "finalizeEvaluationReport",
  ]);
  const permission = approveActions.has(action)
    ? "purchases.approve"
    : evaluateActions.has(action)
      ? "purchases.evaluate"
      : "purchases.write";
  const legacy = approveActions.has(action)
    ? "company.identity.write"
    : evaluateActions.has(action)
      ? "hse.write"
      : "maintenance.write";
  if (!hasPermission(session, companyId, permission, legacy)) {
    return error("Cette action Achats n’est pas autorisée par votre rôle", 403);
  }
  const db = getDb();
  const actor = session.user.email.toLowerCase();

  if (action === "savePolicy") {
    const technicalWeight = score(payload.defaultTechnicalWeight);
    const financialWeight = score(payload.defaultFinancialWeight);
    if (technicalWeight + financialWeight !== 100) {
      return error("La pondération technique et financière doit totaliser 100 %");
    }
    const values = {
      companyId,
      highValueThresholdXof: integer(payload.highValueThresholdXof),
      defaultTechnicalWeight: technicalWeight,
      defaultFinancialWeight: financialWeight,
      lowEvaluatorCount: Math.max(2, Math.min(3, integer(payload.lowEvaluatorCount) || 2)),
      highEvaluatorCount: Math.max(2, Math.min(3, integer(payload.highEvaluatorCount) || 3)),
      reviewPeriodMonths: Math.max(1, Math.min(60, integer(payload.reviewPeriodMonths) || 12)),
      createdBy: actor,
      updatedAt: now(),
    };
    await db
      .insert(procurementPolicies)
      .values(values)
      .onConflictDoUpdate({
        target: procurementPolicies.companyId,
        set: values,
      });
    await audit(companyId, "procurement.policy_updated", actor, {
      highValueThresholdXof: values.highValueThresholdXof,
      weights: `${technicalWeight}/${financialWeight}`,
    });
    return Response.json({ ok: true });
  }

  if (action === "createConsultation") {
    const title = clean(payload.title, 220);
    const consultationScope = clean(payload.scope, 1_500);
    const specifications = clean(payload.specifications, 4_000);
    if (!title || !consultationScope || !specifications) {
      return error("Objet, périmètre et exigences sont obligatoires");
    }
    const [policy] = await db
      .select()
      .from(procurementPolicies)
      .where(eq(procurementPolicies.companyId, companyId))
      .limit(1);
    const amount = integer(payload.estimatedAmountXof);
    const threshold = policy?.highValueThresholdXof || 0;
    const automaticHighValue = threshold > 0 && amount >= threshold;
    const method = threshold
      ? automaticHighValue
        ? "AO"
        : "DRP"
      : oneOf(payload.method, ["DRP", "AO"], "DRP");
    const technicalWeight =
      policy?.defaultTechnicalWeight || score(payload.technicalWeight) || 70;
    const financialWeight =
      policy?.defaultFinancialWeight || score(payload.financialWeight) || 30;
    if (technicalWeight + financialWeight !== 100) {
      return error("La pondération technique et financière doit totaliser 100 %");
    }
    const requiredEvaluatorCount = threshold
      ? automaticHighValue
        ? policy?.highEvaluatorCount || 3
        : policy?.lowEvaluatorCount || 2
      : Math.max(2, Math.min(3, integer(payload.requiredEvaluatorCount) || 2));
    const [consultation] = await db
      .insert(procurementConsultations)
      .values({
        companyId,
        reference: reference(method),
        method,
        title,
        scope: consultationScope,
        specifications,
        estimatedAmountXof: amount,
        technicalWeight,
        financialWeight,
        requiredEvaluatorCount,
        status: "open",
        submissionDeadline: clean(payload.submissionDeadline, 20),
        evaluationObjective: clean(payload.evaluationObjective, 2_000),
        procedureSummary:
          clean(payload.procedureSummary, 2_000) ||
          "Établissement du cahier des charges\nTransmission aux prestataires consultés\nSuivi et clarification des points d’incompréhension\nRéception et évaluation indépendante des offres",
        createdBy: actor,
      })
      .returning();
    const technical = parseCriteria(payload.technicalCriteria, [
      "1. Compréhension globale de la demande > Compréhension du contexte|3",
      "1. Compréhension globale de la demande > Compréhension des objectifs|9",
      "1. Compréhension globale de la demande > Perception des enjeux et contraintes|4",
      "1. Compréhension globale de la demande > Reformulation du besoin|2",
      "1. Compréhension globale de la demande > Engagements et attestations requis|5",
      "2. Démarche proposée > Tableau synoptique|1",
      "2. Démarche proposée > Contenu clé|10",
      "2. Démarche proposée > Pertinence des méthodes|8",
      "2. Démarche proposée > Déroulement et chronogramme|4",
      "2. Démarche proposée > Respect des contraintes du cahier des charges|3",
      "2. Démarche proposée > Qualité des supports et outils|5",
      "2. Démarche proposée > Processus d’évaluation et de contrôle|3",
      "2. Démarche proposée > Pilotage, suivi et organisation|3",
      "3. Équipe proposée > Profil et qualification|10",
      "3. Équipe proposée > Expérience professionnelle|10",
      "3. Équipe proposée > Missions similaires|20",
    ]);
    const technicalTotal = technical.reduce(
      (sum, criterion) => sum + criterion.weight,
      0,
    );
    if (technicalTotal !== 100) {
      await db
        .delete(procurementConsultations)
        .where(eq(procurementConsultations.id, consultation.id));
      return error(
        `Le barème technique doit totaliser 100 points (total actuel : ${technicalTotal})`,
      );
    }
    await db.insert(procurementCriteria).values(
      technical.map((criterion, index) => ({
        companyId,
        consultationId: consultation.id,
        axis: "technical",
        ...criterion,
        sortOrder: index,
      })),
    );
    await audit(companyId, "procurement.consultation_created", actor, {
      consultationId: consultation.id,
      reference: consultation.reference,
      method,
      requiredEvaluatorCount,
    });
    return Response.json({ consultation }, { status: 201 });
  }

  if (action === "submitBid") {
    const consultationId = Number(payload.consultationId);
    const supplierId = Number(payload.supplierId);
    const [consultation] = await db
      .select()
      .from(procurementConsultations)
      .where(
        and(
          eq(procurementConsultations.id, consultationId),
          eq(procurementConsultations.companyId, companyId),
        ),
      )
      .limit(1);
    const [supplier] = await db
      .select()
      .from(suppliers)
      .where(and(eq(suppliers.id, supplierId), eq(suppliers.companyId, companyId)))
      .limit(1);
    if (!consultation || !supplier) {
      return error("Consultation ou prestataire hors du tenant", 404);
    }
    const [existing] = await db
      .select({ id: procurementBids.id })
      .from(procurementBids)
      .where(
        and(
          eq(procurementBids.consultationId, consultationId),
          eq(procurementBids.supplierId, supplierId),
        ),
      )
      .limit(1);
    if (existing) return error("Une offre existe déjà pour ce prestataire");
    const [bid] = await db
      .insert(procurementBids)
      .values({
        companyId,
        consultationId,
        supplierId,
        offerReference: clean(payload.offerReference, 120),
        amountXof: integer(payload.amountXof),
        submittedAt: clean(payload.submittedAt, 30) || now(),
      })
      .returning();
    await db
      .update(procurementConsultations)
      .set({ status: "evaluation" })
      .where(eq(procurementConsultations.id, consultationId));
    await refreshRanking(db, companyId, consultationId);
    await audit(companyId, "procurement.bid_submitted", actor, {
      bidId: bid.id,
      consultationId,
      supplierId,
    });
    return Response.json({ bid }, { status: 201 });
  }

  if (action === "scoreBid") {
    const bidId = Number(payload.bidId);
    const [bid] = await db
      .select()
      .from(procurementBids)
      .where(and(eq(procurementBids.id, bidId), eq(procurementBids.companyId, companyId)))
      .limit(1);
    if (!bid) return error("Offre hors de votre périmètre", 404);
    const [consultation] = await db
      .select()
      .from(procurementConsultations)
      .where(
        and(
          eq(procurementConsultations.id, bid.consultationId),
          eq(procurementConsultations.companyId, companyId),
        ),
      )
      .limit(1);
    if (!consultation || consultation.status === "awarded") {
      return error("Cette consultation n’est plus évaluable");
    }
    const criteria = (
      await db
      .select()
      .from(procurementCriteria)
      .where(
        and(
          eq(procurementCriteria.consultationId, consultation.id),
          eq(procurementCriteria.companyId, companyId),
        ),
      )
    ).filter((criterion) => criterion.axis === "technical");
    const submitted = Array.isArray(payload.scores)
      ? (payload.scores as Array<Record<string, unknown>>)
      : [];
    const values = new Map<number, number>();
    criteria.forEach((criterion) => {
      const submittedScore = submitted.find(
        (entry) => Number(entry.criterionId) === criterion.id,
      );
      if (submittedScore) {
        values.set(
          criterion.id,
          Math.min(criterion.weight, integer(submittedScore.score)),
        );
      }
    });
    if (criteria.some((criterion) => criterion.required && !values.has(criterion.id))) {
      return error("Tous les critères obligatoires doivent être notés");
    }
    const maximumTechnicalScore = criteria.reduce(
      (sum, criterion) => sum + criterion.weight,
      0,
    );
    const rawTechnicalScore = criteria.reduce(
      (sum, criterion) => sum + (values.get(criterion.id) ?? 0),
      0,
    );
    const technicalScore = maximumTechnicalScore
      ? Math.round((rawTechnicalScore / maximumTechnicalScore) * 100)
      : 0;
    const consultationBids = await db
      .select()
      .from(procurementBids)
      .where(eq(procurementBids.consultationId, consultation.id));
    const positiveAmounts = consultationBids
      .map((entry) => entry.amountXof)
      .filter((amount) => amount > 0);
    const lowestAmount = positiveAmounts.length
      ? Math.min(...positiveAmounts)
      : 0;
    const financialScore =
      lowestAmount && bid.amountXof
        ? Math.round((lowestAmount / bid.amountXof) * 100)
        : 0;
    const weightedScore = Math.round(
      (technicalScore * consultation.technicalWeight +
        financialScore * consultation.financialWeight) /
        100,
    );
    const evaluatorEmail = actor;
    const evaluatorName =
      clean(session.user.name, 160) || evaluatorEmail.split("@")[0];
    const [existing] = await db
      .select()
      .from(procurementEvaluations)
      .where(
        and(
          eq(procurementEvaluations.bidId, bidId),
          eq(procurementEvaluations.evaluatorEmail, evaluatorEmail),
        ),
      )
      .limit(1);
    let evaluationId: number;
    if (existing) {
      await db
        .update(procurementEvaluations)
        .set({
          technicalScore,
          financialScore,
          weightedScore,
          recommendation: oneOf(
            payload.recommendation,
            ["qualified", "conditional", "rejected"],
            "qualified",
          ),
          comment: clean(payload.comment, 1_500),
          updatedAt: now(),
        })
        .where(eq(procurementEvaluations.id, existing.id));
      evaluationId = existing.id;
      await db
        .delete(procurementEvaluationScores)
        .where(eq(procurementEvaluationScores.evaluationId, existing.id));
    } else {
      const [evaluation] = await db
        .insert(procurementEvaluations)
        .values({
          companyId,
          consultationId: consultation.id,
          bidId,
          evaluatorEmail,
          evaluatorName,
          technicalScore,
          financialScore,
          weightedScore,
          recommendation: oneOf(
            payload.recommendation,
            ["qualified", "conditional", "rejected"],
            "qualified",
          ),
          comment: clean(payload.comment, 1_500),
          updatedAt: now(),
        })
        .returning();
      evaluationId = evaluation.id;
    }
    if (criteria.length) {
      await db.insert(procurementEvaluationScores).values(
        criteria.map((criterion) => {
          const submittedScore = submitted.find(
            (entry) => Number(entry.criterionId) === criterion.id,
          );
          return {
            companyId,
            evaluationId,
            criterionId: criterion.id,
            score: values.get(criterion.id) ?? 0,
            comment: clean(submittedScore?.comment, 500),
          };
        }),
      );
    }
    await refreshRanking(db, companyId, consultation.id);
    await audit(companyId, "procurement.bid_evaluated", actor, {
      bidId,
      evaluationId,
      weightedScore,
    });
    return Response.json({
      ok: true,
      evaluationId,
      rawTechnicalScore,
      technicalScore,
      financialScore,
      weightedScore,
    });
  }

  if (action === "finalizeEvaluationReport") {
    const consultationId = Number(payload.consultationId);
    const [consultation] = await db
      .select()
      .from(procurementConsultations)
      .where(
        and(
          eq(procurementConsultations.id, consultationId),
          eq(procurementConsultations.companyId, companyId),
        ),
      )
      .limit(1);
    if (!consultation) return error("Consultation hors de votre périmètre", 404);
    await refreshRanking(db, companyId, consultationId);
    const rankedBids = (
      await db
        .select()
        .from(procurementBids)
        .where(eq(procurementBids.consultationId, consultationId))
    ).sort((left, right) => right.weightedScore - left.weightedScore);
    if (!rankedBids.length) return error("Aucune offre n’a été enregistrée");
    const incomplete = rankedBids.filter(
      (bid) => bid.evaluationCount < consultation.requiredEvaluatorCount,
    );
    if (incomplete.length) {
      return error(
        `Le PV ne peut être finalisé qu’après ${consultation.requiredEvaluatorCount} évaluations indépendantes par offre`,
      );
    }
    const recommendedBid = rankedBids[0];
    const [recommendedSupplier] = await db
      .select()
      .from(suppliers)
      .where(eq(suppliers.id, recommendedBid.supplierId))
      .limit(1);
    const recommendation =
      clean(payload.provisionalRecommendation, 2_000) ||
      `Attribution provisoire recommandée à ${recommendedSupplier?.name || "l’offre classée première"} pour un montant de ${recommendedBid.amountXof.toLocaleString("fr-FR")} FCFA HTVA.`;
    const finalizedAt = now();
    await db
      .update(procurementConsultations)
      .set({
        evaluationHighlights: clean(payload.evaluationHighlights, 2_000),
        clarificationPoints: clean(payload.clarificationPoints, 2_000),
        provisionalRecommendation: recommendation,
        reportStatus: "final",
        reportFinalizedAt: finalizedAt,
      })
      .where(eq(procurementConsultations.id, consultationId));
    await audit(companyId, "procurement.evaluation_report_finalized", actor, {
      consultationId,
      recommendedBidId: recommendedBid.id,
      supplierId: recommendedBid.supplierId,
      score: recommendedBid.weightedScore,
    });
    return Response.json({
      ok: true,
      consultationId,
      recommendedBidId: recommendedBid.id,
      finalizedAt,
    });
  }

  if (action === "awardBid") {
    const bidId = Number(payload.bidId);
    const [bid] = await db
      .select()
      .from(procurementBids)
      .where(and(eq(procurementBids.id, bidId), eq(procurementBids.companyId, companyId)))
      .limit(1);
    if (!bid) return error("Offre hors de votre périmètre", 404);
    const [consultation] = await db
      .select()
      .from(procurementConsultations)
      .where(eq(procurementConsultations.id, bid.consultationId))
      .limit(1);
    if (!consultation || consultation.companyId !== companyId) {
      return error("Consultation hors de votre périmètre", 404);
    }
    await refreshRanking(db, companyId, consultation.id);
    const eligibleBids = await db
      .select()
      .from(procurementBids)
      .where(eq(procurementBids.consultationId, consultation.id));
    const incomplete = eligibleBids.filter(
      (entry) =>
        entry.status !== "rejected" &&
        entry.evaluationCount < consultation.requiredEvaluatorCount,
    );
    if (incomplete.length) {
      return error(
        `Chaque offre doit réunir ${consultation.requiredEvaluatorCount} évaluations indépendantes avant attribution`,
      );
    }
    await Promise.all(
      eligibleBids.map((entry) =>
        db
          .update(procurementBids)
          .set({
            status: entry.id === bidId ? "awarded" : "rejected",
            decisionNote:
              entry.id === bidId
                ? clean(payload.decisionNote, 1_500)
                : "Non retenue après compilation multicritère",
          })
          .where(eq(procurementBids.id, entry.id)),
      ),
    );
    await db
      .update(procurementConsultations)
      .set({
        status: "awarded",
        awardedBidId: bidId,
        awardDecision: clean(payload.decisionNote, 1_500),
      })
      .where(eq(procurementConsultations.id, consultation.id));
    await audit(companyId, "procurement.consultation_awarded", actor, {
      consultationId: consultation.id,
      bidId,
      supplierId: bid.supplierId,
      weightedScore: bid.weightedScore,
    });
    return Response.json({ ok: true });
  }

  if (action === "assessRisk") {
    const supplierId = Number(payload.supplierId);
    const [supplier] = await db
      .select()
      .from(suppliers)
      .where(and(eq(suppliers.id, supplierId), eq(suppliers.companyId, companyId)))
      .limit(1);
    if (!supplier) return error("Prestataire hors de votre périmètre", 404);
    const likelihood = rating(payload.likelihood);
    const impact = rating(payload.impact);
    const residualLikelihood = rating(payload.residualLikelihood);
    const residualImpact = rating(payload.residualImpact);
    const residualScore = residualLikelihood * residualImpact;
    const riskLevel =
      residualScore >= 15 ? "high" : residualScore >= 8 ? "medium" : "low";
    const [risk] = await db
      .insert(supplierRiskAssessments)
      .values({
        companyId,
        supplierId,
        scope: clean(payload.scope, 600),
        riskCategory: oneOf(
          payload.riskCategory,
          ["quality", "delivery", "continuity", "hse", "compliance", "financial", "data"],
          "quality",
        ),
        likelihood,
        impact,
        riskScore: likelihood * impact,
        controls: clean(payload.controls, 1_500),
        residualLikelihood,
        residualImpact,
        residualScore,
        owner: clean(payload.owner, 160),
        reviewDate: clean(payload.reviewDate, 20),
        status: oneOf(payload.status, ["open", "controlled", "accepted"], "open"),
        createdBy: actor,
      })
      .returning();
    await db
      .update(suppliers)
      .set({ riskLevel })
      .where(eq(suppliers.id, supplierId));
    await audit(companyId, "procurement.supplier_risk_assessed", actor, {
      riskId: risk.id,
      supplierId,
      residualScore,
    });
    return Response.json({ risk }, { status: 201 });
  }

  if (action === "reviewSupplier") {
    const supplierId = Number(payload.supplierId);
    const [supplier] = await db
      .select()
      .from(suppliers)
      .where(and(eq(suppliers.id, supplierId), eq(suppliers.companyId, companyId)))
      .limit(1);
    if (!supplier) return error("Prestataire hors de votre périmètre", 404);
    const dimensions = [
      score(payload.qualityScore),
      score(payload.deliveryScore),
      score(payload.serviceScore),
      score(payload.complianceScore),
      score(payload.hseScore),
    ];
    const overallScore = Math.round(
      dimensions.reduce((sum, value) => sum + value, 0) / dimensions.length,
    );
    const decision = oneOf(
      payload.decision,
      ["approved", "conditional", "improvement", "suspended", "rejected"],
      overallScore >= 80 ? "approved" : overallScore >= 60 ? "conditional" : "improvement",
    );
    const nextReviewAt = clean(payload.nextReviewAt, 20);
    const [review] = await db
      .insert(supplierPerformanceReviews)
      .values({
        companyId,
        supplierId,
        period: clean(payload.period, 80) || new Date().getFullYear().toString(),
        qualityScore: dimensions[0],
        deliveryScore: dimensions[1],
        serviceScore: dimensions[2],
        complianceScore: dimensions[3],
        hseScore: dimensions[4],
        overallScore,
        decision,
        observations: clean(payload.observations, 1_500),
        improvementPlan: clean(payload.improvementPlan, 1_500),
        nextReviewAt,
        evaluatedBy: actor,
      })
      .returning();
    await db
      .update(suppliers)
      .set({
        averageScore: overallScore,
        qualificationStatus: decision,
        lastEvaluationAt: now(),
        nextEvaluationAt: nextReviewAt,
        status: ["suspended", "rejected"].includes(decision) ? "inactive" : "active",
      })
      .where(eq(suppliers.id, supplierId));
    await audit(companyId, "procurement.supplier_reviewed", actor, {
      reviewId: review.id,
      supplierId,
      overallScore,
      decision,
    });
    return Response.json({ review }, { status: 201 });
  }

  if (action === "checkConformity") {
    const supplierId = Number(payload.supplierId);
    const purchaseOrderId = Number(payload.purchaseOrderId) || null;
    const [supplier] = await db
      .select()
      .from(suppliers)
      .where(and(eq(suppliers.id, supplierId), eq(suppliers.companyId, companyId)))
      .limit(1);
    if (!supplier) return error("Prestataire hors de votre périmètre", 404);
    if (purchaseOrderId) {
      const [order] = await db
        .select()
        .from(purchaseOrders)
        .where(
          and(
            eq(purchaseOrders.id, purchaseOrderId),
            eq(purchaseOrders.companyId, companyId),
          ),
        )
        .limit(1);
      if (!order || order.supplierId !== supplierId) {
        return error("Commande incompatible avec ce prestataire");
      }
    }
    const criteria = clean(payload.criteria, 2_000);
    if (!criteria) return error("Les critères de vérification sont obligatoires");
    const [check] = await db
      .insert(supplierConformityChecks)
      .values({
        companyId,
        supplierId,
        purchaseOrderId,
        checkType: oneOf(payload.checkType, ["delivery", "service", "audit"], "delivery"),
        criteria,
        conformityStatus: oneOf(
          payload.conformityStatus,
          ["accepted", "accepted_with_reservations", "rejected"],
          "accepted",
        ),
        observations: clean(payload.observations, 1_500),
        nonconformityAction: clean(payload.nonconformityAction, 1_500),
        inspector: clean(payload.inspector, 160) || clean(session.user.name, 160) || actor,
        checkDate: clean(payload.checkDate, 20) || now().slice(0, 10),
      })
      .returning();
    await audit(companyId, "procurement.conformity_checked", actor, {
      checkId: check.id,
      supplierId,
      purchaseOrderId,
      result: check.conformityStatus,
    });
    return Response.json({ check }, { status: 201 });
  }

  if (action === "communicateRequirements") {
    const supplierId = Number(payload.supplierId);
    const consultationId = Number(payload.consultationId) || null;
    const purchaseOrderId = Number(payload.purchaseOrderId) || null;
    const [supplier] = await db
      .select()
      .from(suppliers)
      .where(and(eq(suppliers.id, supplierId), eq(suppliers.companyId, companyId)))
      .limit(1);
    if (!supplier) return error("Prestataire hors de votre périmètre", 404);
    if (consultationId) {
      const [consultation] = await db
        .select({ companyId: procurementConsultations.companyId })
        .from(procurementConsultations)
        .where(eq(procurementConsultations.id, consultationId))
        .limit(1);
      if (!consultation || consultation.companyId !== companyId) {
        return error("Consultation hors de votre périmètre", 403);
      }
    }
    if (purchaseOrderId) {
      const [order] = await db
        .select({
          companyId: purchaseOrders.companyId,
          supplierId: purchaseOrders.supplierId,
        })
        .from(purchaseOrders)
        .where(eq(purchaseOrders.id, purchaseOrderId))
        .limit(1);
      if (
        !order ||
        order.companyId !== companyId ||
        order.supplierId !== supplierId
      ) {
        return error("Commande incompatible avec ce prestataire", 403);
      }
    }
    const requirements = clean(payload.requirements, 4_000);
    if (!requirements) return error("Les exigences à communiquer sont obligatoires");
    const status = oneOf(payload.status, ["sent", "acknowledged"], "sent");
    const communicatedAt = now();
    const [communication] = await db
      .insert(supplierRequirementCommunications)
      .values({
        companyId,
        supplierId,
        consultationId,
        purchaseOrderId,
        subject: clean(payload.subject, 220),
        requirements,
        channel: oneOf(payload.channel, ["email", "portal", "letter", "meeting"], "email"),
        recipient: clean(payload.recipient, 180) || supplier.email,
        status,
        communicatedAt,
        acknowledgedAt: status === "acknowledged" ? communicatedAt : "",
        createdBy: actor,
      })
      .returning();
    if (purchaseOrderId) {
      await db
        .update(purchaseOrders)
        .set({ requirementsCommunicatedAt: communicatedAt })
        .where(
          and(
            eq(purchaseOrders.id, purchaseOrderId),
            eq(purchaseOrders.companyId, companyId),
          ),
        );
    }
    if (status === "acknowledged") {
      await db
        .update(suppliers)
        .set({ requirementsAcknowledgedAt: communicatedAt })
        .where(eq(suppliers.id, supplierId));
    }
    await audit(companyId, "procurement.requirements_communicated", actor, {
      communicationId: communication.id,
      supplierId,
      channel: communication.channel,
      status,
    });
    return Response.json({ communication }, { status: 201 });
  }

  if (action === "acknowledgeRequirements") {
    const communicationId = Number(payload.communicationId);
    const [communication] = await db
      .select()
      .from(supplierRequirementCommunications)
      .where(
        and(
          eq(supplierRequirementCommunications.id, communicationId),
          eq(supplierRequirementCommunications.companyId, companyId),
        ),
      )
      .limit(1);
    if (!communication) return error("Communication hors de votre périmètre", 404);
    const acknowledgedAt = now();
    await db
      .update(supplierRequirementCommunications)
      .set({ status: "acknowledged", acknowledgedAt })
      .where(eq(supplierRequirementCommunications.id, communicationId));
    await db
      .update(suppliers)
      .set({ requirementsAcknowledgedAt: acknowledgedAt })
      .where(eq(suppliers.id, communication.supplierId));
    await audit(companyId, "procurement.requirements_acknowledged", actor, {
      communicationId,
      supplierId: communication.supplierId,
    });
    return Response.json({ ok: true });
  }

  if (action === "createEvidence") {
    const title = clean(payload.title, 220);
    if (!title) return error("Le titre de la preuve est obligatoire");
    const entityType = oneOf(
      payload.entityType,
      ["supplier", "consultation", "order", "check", "risk", "review"],
      "supplier",
    );
    const entityId = integer(payload.entityId);
    if (!entityId) return error("L’objet rattaché est obligatoire");
    let targetCompanyId: number | null = null;
    if (entityType === "supplier") {
      const [row] = await db.select({ companyId: suppliers.companyId }).from(suppliers).where(eq(suppliers.id, entityId)).limit(1);
      targetCompanyId = row?.companyId ?? null;
    } else if (entityType === "consultation") {
      const [row] = await db.select({ companyId: procurementConsultations.companyId }).from(procurementConsultations).where(eq(procurementConsultations.id, entityId)).limit(1);
      targetCompanyId = row?.companyId ?? null;
    } else if (entityType === "order") {
      const [row] = await db.select({ companyId: purchaseOrders.companyId }).from(purchaseOrders).where(eq(purchaseOrders.id, entityId)).limit(1);
      targetCompanyId = row?.companyId ?? null;
    } else if (entityType === "check") {
      const [row] = await db.select({ companyId: supplierConformityChecks.companyId }).from(supplierConformityChecks).where(eq(supplierConformityChecks.id, entityId)).limit(1);
      targetCompanyId = row?.companyId ?? null;
    } else if (entityType === "risk") {
      const [row] = await db.select({ companyId: supplierRiskAssessments.companyId }).from(supplierRiskAssessments).where(eq(supplierRiskAssessments.id, entityId)).limit(1);
      targetCompanyId = row?.companyId ?? null;
    } else if (entityType === "review") {
      const [row] = await db.select({ companyId: supplierPerformanceReviews.companyId }).from(supplierPerformanceReviews).where(eq(supplierPerformanceReviews.id, entityId)).limit(1);
      targetCompanyId = row?.companyId ?? null;
    }
    if (targetCompanyId !== companyId) {
      return error("L’objet documentaire appartient à un autre tenant", 403);
    }
    const [evidence] = await db
      .insert(procurementEvidenceRecords)
      .values({
        companyId,
        entityType,
        entityId,
        recordType: oneOf(
          payload.recordType,
          [
            "control_report",
            "audit_report",
            "annual_evaluation",
            "risk_assessment",
            "requirements",
            "offer",
            "award_decision",
            "other",
          ],
          "other",
        ),
        title,
        documentReference: clean(payload.documentReference, 120),
        retentionUntil: clean(payload.retentionUntil, 20),
        status: oneOf(payload.status, ["valid", "expired", "archived"], "valid"),
        createdBy: actor,
      })
      .returning();
    await audit(companyId, "procurement.evidence_registered", actor, {
      evidenceId: evidence.id,
      recordType: evidence.recordType,
    });
    return Response.json({ evidence }, { status: 201 });
  }

  return error("Action Achats inconnue");
}
