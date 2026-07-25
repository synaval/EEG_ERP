import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "../../../../../../db";
import {
  companies,
  procurementBids,
  procurementConsultations,
  procurementCriteria,
  procurementEvaluations,
  procurementEvaluationScores,
  suppliers,
} from "../../../../../../db/schema";
import {
  canAccessCompany,
  getErpSession,
} from "../../../../../crm/auth";

const html = (value: unknown) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
const money = (value: unknown) =>
  `${new Intl.NumberFormat("fr-FR").format(Number(value) || 0)} FCFA`;
const date = (value: unknown) =>
  value
    ? new Date(String(value)).toLocaleDateString("fr-FR", {
        timeZone: "Africa/Dakar",
      })
    : "—";
const lines = (value: unknown) =>
  html(value).replace(/\r?\n/g, "<br>");
const round = (value: unknown) =>
  Math.round((Number(value) || 0) * 100) / 100;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getErpSession();
  if (!session) return Response.json({ error: "Accès refusé" }, { status: 403 });
  const { id } = await params;
  const consultationId = Number(id);
  const db = getDb();
  const [consultation] = await db
    .select()
    .from(procurementConsultations)
    .where(eq(procurementConsultations.id, consultationId))
    .limit(1);
  if (!consultation) {
    return Response.json({ error: "Consultation introuvable" }, { status: 404 });
  }
  if (
    !canAccessCompany(session, consultation.companyId, "purchases.read") &&
    !canAccessCompany(session, consultation.companyId, "maintenance.read")
  ) {
    return Response.json({ error: "Rapport hors de votre périmètre" }, { status: 403 });
  }
  const [company] = await db
    .select()
    .from(companies)
    .where(eq(companies.id, consultation.companyId))
    .limit(1);
  const [bidRows, criteria, evaluations, supplierRows] = await Promise.all([
    db
      .select()
      .from(procurementBids)
      .where(eq(procurementBids.consultationId, consultationId)),
    db
      .select()
      .from(procurementCriteria)
      .where(eq(procurementCriteria.consultationId, consultationId))
      .orderBy(procurementCriteria.sortOrder),
    db
      .select()
      .from(procurementEvaluations)
      .where(eq(procurementEvaluations.consultationId, consultationId)),
    db
      .select()
      .from(suppliers)
      .where(eq(suppliers.companyId, consultation.companyId)),
  ]);
  const evaluationIds = evaluations.map((row) => row.id);
  const scoreRows = evaluationIds.length
    ? await db
        .select()
        .from(procurementEvaluationScores)
        .where(
          and(
            eq(procurementEvaluationScores.companyId, consultation.companyId),
            inArray(procurementEvaluationScores.evaluationId, evaluationIds),
          ),
        )
    : [];
  const supplier = (supplierId: number) =>
    supplierRows.find((row) => row.id === supplierId);
  const technicalCriteria = criteria.filter(
    (criterion) => criterion.axis === "technical",
  );
  const categories = [
    ...new Set(technicalCriteria.map((row) => row.category)),
  ];
  const evaluatorEmails = [
    ...new Set(evaluations.map((row) => row.evaluatorEmail)),
  ];
  const evaluatorName = (email: string) =>
    evaluations.find((row) => row.evaluatorEmail === email)?.evaluatorName ||
    email;
  const maximumAverage = Math.max(
    0,
    ...bidRows.map((bid) => Number(bid.technicalAverage) || 0),
  );
  const ranked = [...bidRows].sort(
    (left, right) => right.weightedScore - left.weightedScore,
  );

  const detailedTables = ranked
    .map((bid) => {
      const bidEvaluations = evaluations.filter(
        (evaluation) => evaluation.bidId === bid.id,
      );
      const categoryRows = categories
        .map((category) => {
          const categoryCriteria = criteria.filter(
            (criterion) =>
              criterion.axis === "technical" &&
              criterion.category === category,
          );
          const rows = categoryCriteria
            .map((criterion) => {
              const cells = evaluatorEmails
                .map((email) => {
                  const evaluation = bidEvaluations.find(
                    (entry) => entry.evaluatorEmail === email,
                  );
                  const value = evaluation
                    ? scoreRows.find(
                        (entry) =>
                          entry.evaluationId === evaluation.id &&
                          entry.criterionId === criterion.id,
                      )?.score
                    : null;
                  return `<td class="number">${value ?? "—"}</td>`;
                })
                .join("");
              return `<tr><td>${html(criterion.label)}</td><td class="number max">${criterion.weight}</td>${cells}</tr>`;
            })
            .join("");
          const categoryMaximum = categoryCriteria.reduce(
            (sum, criterion) => sum + criterion.weight,
            0,
          );
          const subtotalCells = evaluatorEmails
            .map((email) => {
              const evaluation = bidEvaluations.find(
                (entry) => entry.evaluatorEmail === email,
              );
              const subtotal = evaluation
                ? categoryCriteria.reduce(
                    (sum, criterion) =>
                      sum +
                      (scoreRows.find(
                        (entry) =>
                          entry.evaluationId === evaluation.id &&
                          entry.criterionId === criterion.id,
                      )?.score || 0),
                    0,
                  )
                : null;
              return `<td class="number">${subtotal ?? "—"}</td>`;
            })
            .join("");
          return `<tr class="section"><td colspan="${2 + evaluatorEmails.length}">${html(category)}</td></tr>${rows}<tr class="subtotal"><td>Sous-total</td><td class="number">${categoryMaximum}</td>${subtotalCells}</tr>`;
        })
        .join("");
      const totalCells = evaluatorEmails
        .map((email) => {
          const evaluation = bidEvaluations.find(
            (entry) => entry.evaluatorEmail === email,
          );
          return `<td class="number">${evaluation?.technicalScore ?? "—"}</td>`;
        })
        .join("");
      return `
        <section class="provider-sheet">
          <div class="sheet-title">
            <div><small>OFFRE TECHNIQUE</small><h2>${html(supplier(bid.supplierId)?.name)}</h2></div>
            <span>${html(bid.offerReference || "Sans référence")}</span>
          </div>
          <table>
            <thead><tr><th>Critère d’évaluation</th><th>Barème</th>${evaluatorEmails.map((email) => `<th>${html(evaluatorName(email))}</th>`).join("")}</tr></thead>
            <tbody>${categoryRows}<tr class="total"><td>TOTAL TECHNIQUE</td><td class="number">100</td>${totalCells}</tr></tbody>
          </table>
        </section>`;
    })
    .join("");

  const synthesisRows = ranked
    .map((bid, index) => {
      const technicalNormalized = maximumAverage
        ? round((Number(bid.technicalAverage) / maximumAverage) * 100)
        : 0;
      const technicalWeighted = round(
        (technicalNormalized * consultation.technicalWeight) / 100,
      );
      const financialWeighted = round(
        (Number(bid.financialAverage) * consultation.financialWeight) / 100,
      );
      return `<tr>
        <td><b>${index + 1}</b></td>
        <td><b>${html(supplier(bid.supplierId)?.name)}</b><small>${html(bid.offerReference)}</small></td>
        <td class="number">${round(bid.technicalAverage)}</td>
        <td class="number">${technicalNormalized}</td>
        <td class="number accent">${technicalWeighted}</td>
        <td class="number">${html(money(bid.amountXof))}</td>
        <td class="number">${round(bid.financialAverage)}</td>
        <td class="number accent">${financialWeighted}</td>
        <td class="number final">${round(bid.weightedScore)}</td>
      </tr>`;
    })
    .join("");

  const visaRows = evaluatorEmails
    .map((email, index) => {
      const evaluation = evaluations.find(
        (entry) => entry.evaluatorEmail === email,
      );
      return `<tr><td>${index + 1}</td><td>${html(evaluatorName(email))}</td><td>${html(email)}</td><td>${date(evaluation?.updatedAt)}</td><td>Évaluation enregistrée</td></tr>`;
    })
    .join("");

  const document = `<!doctype html>
  <html lang="fr">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>PV ${html(consultation.reference)}</title>
    <style>
      :root{--blue:#079bd3;--navy:#162733;--red:#a72436;--line:#d7dde0;--soft:#f3f6f7}
      *{box-sizing:border-box}body{margin:0;background:#e9eef0;color:#223641;font-family:Arial,sans-serif}
      .toolbar{position:sticky;top:0;z-index:5;display:flex;justify-content:space-between;align-items:center;padding:12px 24px;background:#172832;color:#fff}
      .toolbar b{font-size:13px}.toolbar button{border:0;border-radius:4px;background:var(--red);padding:10px 15px;color:#fff;font-weight:700;cursor:pointer}
      main{width:min(1180px,calc(100% - 32px));margin:20px auto;background:#fff;box-shadow:0 12px 36px #26343b22}
      .cover{display:grid;grid-template-columns:1fr auto;gap:25px;border-top:8px solid var(--blue);padding:34px 40px}
      .brand small,.sheet-title small,.pv-grid small{color:var(--red);font-size:10px;font-weight:800;letter-spacing:.12em}
      .brand h1{margin:8px 0 5px;font:700 27px Georgia,serif}.brand p{margin:0;color:#6d7b82;font-size:12px}
      .reference{border-left:1px solid var(--line);padding-left:25px;text-align:right}.reference b,.reference span{display:block}.reference b{font-size:16px}.reference span{margin-top:5px;color:#718087;font-size:11px}
      .pv-grid{display:grid;grid-template-columns:1fr 1fr;border-top:1px solid var(--line);background:var(--line);gap:1px}
      .pv-grid article{background:#fff;padding:22px 28px}.pv-grid article.wide{grid-column:1/-1}.pv-grid h3{margin:6px 0 9px;font-size:14px}.pv-grid p{margin:0;color:#56666f;font-size:11px;line-height:1.55}
      .provider-sheet{border-top:8px solid var(--soft);padding:25px 32px}.sheet-title{display:flex;justify-content:space-between;gap:20px;align-items:center;margin-bottom:14px}
      .sheet-title h2{margin:4px 0 0;font:700 20px Georgia,serif}.sheet-title>span{border-radius:18px;background:#eef4f6;padding:8px 12px;color:#5d6c73;font-size:10px;font-weight:700}
      table{width:100%;border-collapse:collapse;font-size:10px}th{background:var(--navy);color:#fff;padding:9px;text-align:left}td{border:1px solid var(--line);padding:8px;vertical-align:top}.number{text-align:right;font-variant-numeric:tabular-nums}.max{font-weight:800}
      .section td{background:#dff2fa;color:#176080;font-weight:800}.subtotal td{background:#eef1f2;font-weight:800}.total td{background:#d6dadd;font-size:11px;font-weight:900}
      .synthesis{border-top:8px solid var(--soft);padding:28px 32px}.synthesis h2,.visas h2{margin:0 0 15px;font:700 21px Georgia,serif}.synthesis small{display:block;color:#76858c;font-size:9px}.accent{background:#fff7d6;font-weight:800}.final{background:#dff2e8;color:#126441;font-size:12px;font-weight:900}
      .recommendation{margin-top:18px;border-left:5px solid var(--red);background:#fff4f5;padding:15px 17px}.recommendation b{display:block;margin-bottom:5px;color:var(--red);font-size:10px}.recommendation p{margin:0;font-size:12px;line-height:1.5}
      .visas{padding:28px 32px 38px}.footer{padding:15px 32px;background:var(--navy);color:#cbd5da;font-size:9px;text-align:center}
      @media(max-width:760px){main{width:100%;margin:0}.cover,.pv-grid{grid-template-columns:1fr}.reference{border-top:1px solid var(--line);border-left:0;padding:15px 0 0;text-align:left}.pv-grid article.wide{grid-column:auto}.provider-sheet,.synthesis,.visas{overflow:auto;padding:20px 15px}table{min-width:800px}}
      @media print{body{background:#fff}.toolbar{display:none}main{width:100%;margin:0;box-shadow:none}.provider-sheet,.synthesis,.visas{break-inside:avoid}.provider-sheet{break-before:page}.footer{color:#000;background:#fff;border-top:1px solid #aaa}}
    </style>
  </head>
  <body>
    <div class="toolbar"><b>Procès-verbal prêt à vérifier</b><button onclick="window.print()">Imprimer / Enregistrer en PDF</button></div>
    <main>
      <section class="cover">
        <div class="brand"><small>${html(company?.tradeName || company?.name || "ENTREPRISE")}</small><h1>Procès-verbal d’évaluation des offres techniques et financières</h1><p>${html(consultation.title)}</p></div>
        <div class="reference"><b>${html(consultation.reference)}</b><span>${html(consultation.method)} · ${consultation.technicalWeight}% technique / ${consultation.financialWeight}% financier</span><span>Finalisé le ${date(consultation.reportFinalizedAt || consultation.createdAt)}</span></div>
      </section>
      <section class="pv-grid">
        <article class="wide"><small>1 — OBJECTIF DE LA CONSULTATION</small><h3>${html(consultation.scope)}</h3><p>${lines(consultation.evaluationObjective || consultation.specifications)}</p></article>
        <article><small>2 — PROCÉDURE</small><h3>Résumé des étapes</h3><p>${lines(consultation.procedureSummary)}</p></article>
        <article><small>3 — PROPOSITIONS REÇUES</small><h3>${bidRows.length} offre(s)</h3><p>${ranked.map((bid) => html(supplier(bid.supplierId)?.name)).join("<br>") || "Aucune"}</p></article>
        <article><small>4 — ASPECTS MARQUANTS</small><h3>Constats du comité</h3><p>${lines(consultation.evaluationHighlights || "À compléter avant validation définitive.")}</p></article>
        <article><small>5 — POINTS DE CADRAGE</small><h3>Clarifications avec le candidat classé premier</h3><p>${lines(consultation.clarificationPoints || "Aucun point de cadrage enregistré.")}</p></article>
      </section>
      ${detailedTables}
      <section class="synthesis">
        <h2>Synthèse et classement final</h2>
        <table><thead><tr><th>Rang</th><th>Prestataire</th><th>Moy. technique /100</th><th>Note technique normalisée</th><th>Technique /${consultation.technicalWeight}</th><th>Offre corrigée HTVA</th><th>Note financière /100</th><th>Financier /${consultation.financialWeight}</th><th>Total /100</th></tr></thead><tbody>${synthesisRows}</tbody></table>
        <div class="recommendation"><b>6 — RECOMMANDATION D’ATTRIBUTION PROVISOIRE</b><p>${lines(consultation.provisionalRecommendation || consultation.awardDecision || "Le comité doit encore formaliser sa recommandation.")}</p></div>
      </section>
      <section class="visas"><h2>Comité d’évaluation et visas numériques</h2><table><thead><tr><th>N°</th><th>Nom et prénom</th><th>Identifiant</th><th>Date</th><th>Visa</th></tr></thead><tbody>${visaRows || '<tr><td colspan="5">Aucune évaluation enregistrée</td></tr>'}</tbody></table></section>
      <div class="footer">${html(company?.name)} · Document généré depuis le module Achats · Données isolées au tenant</div>
    </main>
  </body>
  </html>`;

  return new Response(document, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Disposition": `inline; filename="PV-${consultation.reference}.html"`,
      "Cache-Control": "no-store",
    },
  });
}
