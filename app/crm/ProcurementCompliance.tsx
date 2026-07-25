"use client";

import {
  FormEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useState,
} from "react";

type Row = Record<string, string | number | boolean | null> & { id: number };
type ProcurementData = {
  mode: "network" | "tenant";
  activeCompanyId: number | null;
  policy: Row | null;
  policies: Row[];
  suppliers: Row[];
  purchaseOrders: Row[];
  consultations: Row[];
  criteria: Row[];
  bids: Row[];
  evaluations: Row[];
  evaluationScores: Row[];
  risks: Row[];
  reviews: Row[];
  checks: Row[];
  communications: Row[];
  evidence: Row[];
  evidenceFiles: Row[];
};

const emptyData: ProcurementData = {
  mode: "tenant",
  activeCompanyId: null,
  policy: null,
  policies: [],
  suppliers: [],
  purchaseOrders: [],
  consultations: [],
  criteria: [],
  bids: [],
  evaluations: [],
  evaluationScores: [],
  risks: [],
  reviews: [],
  checks: [],
  communications: [],
  evidence: [],
  evidenceFiles: [],
};

const labels: Record<string, string> = {
  supplier: "Fournisseur",
  service_provider: "Prestataire",
  both: "Fournisseur & prestataire",
  pending: "À qualifier",
  approved: "Qualifié",
  conditional: "Sous conditions",
  improvement: "Plan d’amélioration",
  suspended: "Suspendu",
  rejected: "Rejeté",
  not_assessed: "Non évalué",
  low: "Faible",
  medium: "Modéré",
  high: "Élevé",
  open: "Ouverte",
  evaluation: "En évaluation",
  awarded: "Attribuée",
  submitted: "Déposée",
  evaluating: "Évaluée",
  product: "Produit",
  service: "Service",
  mixed: "Mixte",
  delivery: "Livraison",
  audit: "Audit",
  accepted: "Conforme",
  accepted_with_reservations: "Conforme avec réserves",
  sent: "Transmise",
  acknowledged: "Accusé reçu",
  control_report: "Rapport de contrôle",
  audit_report: "Rapport d’audit",
  annual_evaluation: "Évaluation annuelle",
  risk_assessment: "Analyse de risques",
  requirements: "Exigences communiquées",
  offer: "Offre reçue",
  award_decision: "Décision d’attribution",
  valid: "Valide",
  archived: "Archivée",
  expired: "Échue",
};

const display = (value: unknown) =>
  labels[String(value)] || String(value || "—").replaceAll("_", " ");
const money = (value: unknown) =>
  `${new Intl.NumberFormat("fr-FR").format(Number(value) || 0)} FCFA`;
const date = (value: unknown) =>
  value ? new Date(String(value)).toLocaleDateString("fr-FR") : "—";
const byId = (rows: Row[], id: unknown) =>
  rows.find((row) => row.id === Number(id));
const scoreTone = (value: unknown) => {
  const number = Number(value) || 0;
  return number >= 80 ? "good" : number >= 60 ? "watch" : "risk";
};

export default function ProcurementCompliance({
  view,
  tenantCompanyId,
}: {
  view: string;
  tenantCompanyId: number | null;
}) {
  const [data, setData] = useState<ProcurementData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const load = useCallback(async () => {
    try {
      const query = tenantCompanyId ? `?tenantId=${tenantCompanyId}` : "";
      const response = await fetch(`/api/erp/procurement${query}`, {
        cache: "no-store",
      });
      const body = (await response.json()) as ProcurementData & {
        error?: string;
      };
      if (!response.ok) throw new Error(body.error || "Chargement impossible");
      setData(body);
      setError("");
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Chargement impossible",
      );
    } finally {
      setLoading(false);
    }
  }, [tenantCompanyId]);
  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function post(payload: Record<string, unknown>) {
    if (!tenantCompanyId) {
      setError(
        "Sélectionnez un tenant pour créer ou modifier une donnée Achats.",
      );
      return null;
    }
    setError("");
    setNotice("");
    const response = await fetch("/api/erp/procurement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, tenantScopeId: tenantCompanyId }),
    });
    const body = (await response.json()) as Record<string, unknown> & {
      error?: string;
    };
    if (!response.ok) {
      setError(body.error || "L’opération a échoué");
      return null;
    }
    setNotice("Enregistrement effectué et tracé dans le dossier Achats.");
    await load();
    return body;
  }

  async function uploadEvidence(evidenceId: number, file: File) {
    const form = new FormData();
    form.set("entityType", "procurement_evidence");
    form.set("entityId", String(evidenceId));
    form.set("purpose", "iso_9001_8_4");
    form.set("file", file);
    const response = await fetch("/api/erp/files", { method: "POST", body: form });
    const body = (await response.json()) as { error?: string };
    if (!response.ok) {
      setError(body.error || "Dépôt impossible");
      return;
    }
    setNotice("Fichier versé au dossier de preuves.");
    await load();
  }

  if (loading)
    return <div className="proc-loading">Chargement du contrôle fournisseurs…</div>;
  const disabled = !tenantCompanyId;
  return (
    <div className="proc-console">
      {!tenantCompanyId && (
        <div className="proc-scope-note">
          <b>Hub EEG consolidé — lecture seule</b>
          <span>
            Les indicateurs agrègent le réseau. Sélectionnez un tenant pour
            lancer une consultation, évaluer ou enregistrer un contrôle.
          </span>
        </div>
      )}
      {error && <div className="proc-alert" role="alert">{error}</div>}
      {notice && <div className="proc-notice">{notice}</div>}
      {view === "overview" && <Overview data={data} />}
      {view === "consultations" && (
        <Consultations data={data} post={post} disabled={disabled} />
      )}
      {view === "evaluations" && (
        <Evaluations data={data} post={post} disabled={disabled} />
      )}
      {view === "suppliers" && (
        <Providers data={data} post={post} disabled={disabled} />
      )}
      {view === "risks" && (
        <Risks data={data} post={post} disabled={disabled} />
      )}
      {view === "controls" && (
        <Controls data={data} post={post} disabled={disabled} />
      )}
      {view === "evidence" && (
        <Evidence
          data={data}
          post={post}
          upload={uploadEvidence}
          disabled={disabled}
        />
      )}
      {view === "orders" && <Orders data={data} />}
    </div>
  );
}

function CardForm({
  eyebrow,
  title,
  children,
  submitLabel,
  disabled,
  submit,
}: {
  eyebrow: string;
  title: string;
  children: ReactNode;
  submitLabel: string;
  disabled: boolean;
  submit: (values: Record<string, FormDataEntryValue>) => Promise<void>;
}) {
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await submit(Object.fromEntries(new FormData(event.currentTarget).entries()));
  }
  return (
    <form className="proc-form" onSubmit={onSubmit}>
      <header>
        <small>{eyebrow}</small>
        <h3>{title}</h3>
      </header>
      <div className="proc-form-fields">{children}</div>
      <button disabled={disabled}>{submitLabel}</button>
    </form>
  );
}

function ProviderSelect({
  rows,
  name = "supplierId",
  required = true,
}: {
  rows: Row[];
  name?: string;
  required?: boolean;
}) {
  return (
    <label>
      Prestataire externe
      <select name={name} required={required} defaultValue="">
        <option value="">Sélectionner…</option>
        {rows.map((row) => (
          <option key={row.id} value={row.id}>
            {row.name} · {display(row.supplierType)}
          </option>
        ))}
      </select>
    </label>
  );
}

function Overview({ data }: { data: ProcurementData }) {
  const configuredPolicies = data.policies.filter(
    (row) => Number(row.highValueThresholdXof) > 0,
  ).length;
  const assessed = data.suppliers.filter(
    (row) => row.riskLevel !== "not_assessed",
  ).length;
  const qualified = data.suppliers.filter((row) =>
    ["approved", "conditional"].includes(String(row.qualificationStatus)),
  ).length;
  const completeChecks = data.checks.filter(
    (row) => row.conformityStatus === "accepted",
  ).length;
  const requirements = [
    {
      code: "8.4.1",
      title: "Évaluation, sélection et réévaluation",
      detail:
        "DRP/AO, critères pondérés, 2 à 3 évaluateurs indépendants, score consolidé et décision.",
      value: `${data.consultations.length} consultations`,
    },
    {
      code: "8.4.1",
      title: "Risques d’externalisation",
      detail:
        "Cotation probabilité × impact, mesures de maîtrise et risque résiduel par prestataire.",
      value: `${data.risks.length} analyses`,
    },
    {
      code: "8.4.2",
      title: "Maîtrise et vérification",
      detail:
        "Contrôle à la livraison, après prestation ou en audit avec résultat et action de non-conformité.",
      value: `${data.checks.length} contrôles`,
    },
    {
      code: "8.4.3",
      title: "Exigences communiquées",
      detail:
        "Exigences, canal, destinataire, date d’envoi et accusé de réception conservés.",
      value: `${data.communications.length} transmissions`,
    },
    {
      code: "7.5 / 8.4",
      title: "Informations documentées",
      detail:
        "Registre de preuves avec référence, durée de conservation, fichier et traçabilité.",
      value: `${data.evidence.length} preuves`,
    },
  ];
  return (
    <>
      <section className="proc-hero">
        <div className="proc-coverage">
          <strong>5/5</strong>
          <span>EXIGENCES OUTILLÉES</span>
        </div>
        <div>
          <small>ISO 9001:2015 · §8.4</small>
          <h2>Maîtrise des fournisseurs et prestataires externes</h2>
          <p>
            Le module couvre désormais le cycle complet, de la consultation à
            la conservation des preuves. Chaque enregistrement reste isolé dans
            le tenant concerné ; EEG dispose uniquement de la consolidation
            réseau en mode hub.
          </p>
          <div className="proc-facts">
            <span><b>{data.suppliers.length}</b> partenaires</span>
            <span><b>{qualified}</b> qualifiés</span>
            <span><b>{assessed}</b> risques évalués</span>
            <span><b>{completeChecks}</b> contrôles conformes</span>
          </div>
        </div>
        <aside>
          <b>POINT DE GOUVERNANCE</b>
          <span>
            {configuredPolicies
              ? `${configuredPolicies} politique(s) de seuil configurée(s).`
              : "Le seuil DRP/AO doit être défini par l’administrateur du tenant avant la première consultation."}
          </span>
        </aside>
      </section>
      <div className="proc-disclaimer">
        <span>!</span>
        <p>
          Cette couverture atteste des fonctions disponibles dans le logiciel.
          La conformité de l’organisme dépend aussi de ses critères approuvés,
          de leur application effective, des habilitations et des preuves
          conservées.
        </p>
      </div>
      <section className="proc-requirements">
        {requirements.map((item) => (
          <article key={`${item.code}-${item.title}`}>
            <header><span>✓</span><small>{item.code}</small></header>
            <h3>{item.title}</h3>
            <p>{item.detail}</p>
            <b>{item.value}</b>
          </article>
        ))}
      </section>
      <section className="proc-plan">
        <header>
          <small>PLAN DE MISE EN SERVICE</small>
          <h3>Complétude opérationnelle du tenant</h3>
        </header>
        <div>
          {[
            ["01", "Politique d’achat", "Définir le seuil DRP/AO, les poids 70/30 et le nombre d’évaluateurs."],
            ["02", "Panel qualifié", "Classer chaque partenaire : fournisseur, prestataire ou mixte, puis évaluer ses risques."],
            ["03", "Contrôles", "Définir les critères d’acceptation sur chaque commande ou prestation."],
            ["04", "Preuves", "Verser rapports, audits, évaluations annuelles et décisions avec durée de conservation."],
          ].map(([number, title, detail]) => (
            <article key={number}>
              <span>{number}</span>
              <h4>{title}</h4>
              <p>{detail}</p>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}

function Consultations({
  data,
  post,
  disabled,
}: {
  data: ProcurementData;
  post: (payload: Record<string, unknown>) => Promise<unknown>;
  disabled: boolean;
}) {
  const policy = data.policy;
  return (
    <>
      <div className="proc-two">
        <CardForm
          eyebrow="GOUVERNANCE"
          title="Politique de consultation"
          submitLabel="Enregistrer la politique"
          disabled={disabled}
          submit={async (values) => {
            await post({ action: "savePolicy", ...values });
          }}
        >
          <label>
            Seuil de passage en AO (FCFA)
            <input
              name="highValueThresholdXof"
              type="number"
              min="1"
              required
              defaultValue={String(policy?.highValueThresholdXof || "")}
              placeholder="Seuil interne approuvé"
            />
          </label>
          <label>
            Évaluateurs sous le seuil
            <select
              name="lowEvaluatorCount"
              defaultValue={String(policy?.lowEvaluatorCount || 2)}
            >
              <option value="2">2 personnes</option>
              <option value="3">3 personnes</option>
            </select>
          </label>
          <label>
            Évaluateurs au-dessus du seuil
            <select
              name="highEvaluatorCount"
              defaultValue={String(policy?.highEvaluatorCount || 3)}
            >
              <option value="2">2 personnes</option>
              <option value="3">3 personnes</option>
            </select>
          </label>
          <label>
            Poids technique (%)
            <input
              name="defaultTechnicalWeight"
              type="number"
              min="0"
              max="100"
              required
              defaultValue={String(policy?.defaultTechnicalWeight || 70)}
            />
          </label>
          <label>
            Poids financier (%)
            <input
              name="defaultFinancialWeight"
              type="number"
              min="0"
              max="100"
              required
              defaultValue={String(policy?.defaultFinancialWeight || 30)}
            />
          </label>
          <label>
            Réévaluation périodique (mois)
            <input
              name="reviewPeriodMonths"
              type="number"
              min="1"
              max="60"
              defaultValue={String(policy?.reviewPeriodMonths || 12)}
            />
          </label>
        </CardForm>
        <CardForm
          eyebrow="SOURCING"
          title="Lancer une DRP ou un AO"
          submitLabel="Ouvrir la consultation"
          disabled={disabled}
          submit={async (values) => {
            await post({ action: "createConsultation", ...values });
          }}
        >
          {!Number(policy?.highValueThresholdXof) && (
            <>
              <label>
                Méthode
                <select name="method" defaultValue="DRP">
                  <option value="DRP">DRP</option>
                  <option value="AO">Appel d’offres</option>
                </select>
              </label>
              <label>
                Évaluateurs requis
                <select name="requiredEvaluatorCount" defaultValue="2">
                  <option value="2">2 personnes</option>
                  <option value="3">3 personnes</option>
                </select>
              </label>
            </>
          )}
          <label className="wide">
            Objet
            <input name="title" required placeholder="Acquisition ou prestation recherchée" />
          </label>
          <label className="wide">
            Périmètre
            <textarea name="scope" required placeholder="Sites, quantités, livrables, exclusions…" />
          </label>
          <label className="wide">
            Exigences à communiquer
            <textarea name="specifications" required placeholder="Spécifications techniques, délais, qualité, HSE, conformité…" />
          </label>
          <label>
            Montant estimé (FCFA)
            <input name="estimatedAmountXof" type="number" min="0" required />
          </label>
          <label>
            Date limite
            <input name="submissionDeadline" type="date" required />
          </label>
          <label className="wide">
            Critères techniques
            <textarea
              name="technicalCriteria"
              defaultValue={"Adéquation technique|40\nMéthodologie et délai|35\nRéférences et compétences|25"}
            />
            <small>Une ligne par critère : libellé|poids interne</small>
          </label>
          <label className="wide">
            Critères financiers
            <textarea
              name="financialCriteria"
              defaultValue={"Prix total|80\nConditions de paiement|20"}
            />
          </label>
        </CardForm>
      </div>
      <ConsultationRegister data={data} />
    </>
  );
}

function ConsultationRegister({ data }: { data: ProcurementData }) {
  return (
    <section className="proc-register">
      <header>
        <div><small>REGISTRE</small><h3>Consultations et critères</h3></div>
        <span>{data.consultations.length} dossiers</span>
      </header>
      <div className="proc-table-wrap">
        <table>
          <thead>
            <tr>
              <th>Référence</th>
              <th>Objet</th>
              <th>Règle</th>
              <th>Critères</th>
              <th>Offres</th>
              <th>Statut</th>
            </tr>
          </thead>
          <tbody>
            {data.consultations.map((row) => {
              const criteria = data.criteria.filter(
                (item) => item.consultationId === row.id,
              );
              const bidCount = data.bids.filter(
                (item) => item.consultationId === row.id,
              ).length;
              return (
                <tr key={row.id}>
                  <td><b>{row.reference}</b><small>{row.method}</small></td>
                  <td><b>{row.title}</b><small>{money(row.estimatedAmountXof)}</small></td>
                  <td><b>{row.technicalWeight}% / {row.financialWeight}%</b><small>{row.requiredEvaluatorCount} évaluateurs</small></td>
                  <td>
                    <div className="proc-tags">
                      {criteria.slice(0, 4).map((item) => (
                        <span key={item.id}>{item.label} · {item.weight}%</span>
                      ))}
                    </div>
                  </td>
                  <td><b>{bidCount}</b></td>
                  <td><State value={row.status} /></td>
                </tr>
              );
            })}
            {!data.consultations.length && (
              <tr><td colSpan={6} className="empty">Aucune consultation enregistrée.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Evaluations({
  data,
  post,
  disabled,
}: {
  data: ProcurementData;
  post: (payload: Record<string, unknown>) => Promise<unknown>;
  disabled: boolean;
}) {
  const openConsultations = data.consultations.filter(
    (row) => !["awarded", "cancelled"].includes(String(row.status)),
  );
  const [selectedBidId, setSelectedBidId] = useState(
    String(data.bids[0]?.id || ""),
  );
  const selectedBid = byId(data.bids, selectedBidId);
  const selectedConsultation = selectedBid
    ? byId(data.consultations, selectedBid.consultationId)
    : null;
  const selectedCriteria = selectedConsultation
    ? data.criteria.filter(
        (row) => row.consultationId === selectedConsultation.id,
      )
    : [];
  return (
    <>
      <div className="proc-two">
        <CardForm
          eyebrow="OFFRES"
          title="Enregistrer une réponse"
          submitLabel="Ajouter l’offre"
          disabled={disabled}
          submit={async (values) => {
            await post({ action: "submitBid", ...values });
          }}
        >
          <label className="wide">
            Consultation
            <select name="consultationId" required defaultValue="">
              <option value="">Sélectionner…</option>
              {openConsultations.map((row) => (
                <option key={row.id} value={row.id}>{row.reference} · {row.title}</option>
              ))}
            </select>
          </label>
          <ProviderSelect rows={data.suppliers} />
          <label>
            Référence de l’offre
            <input name="offerReference" />
          </label>
          <label>
            Montant proposé (FCFA)
            <input name="amountXof" type="number" min="0" required />
          </label>
          <label>
            Date de dépôt
            <input name="submittedAt" type="date" required />
          </label>
        </CardForm>
        <form
          className="proc-form"
          onSubmit={async (event) => {
            event.preventDefault();
            if (!selectedBid || !selectedConsultation) return;
            const values = Object.fromEntries(
              new FormData(event.currentTarget).entries(),
            );
            const scores = selectedCriteria.map((criterion) => ({
              criterionId: criterion.id,
              score: values[`score_${criterion.id}`],
              comment: values[`comment_${criterion.id}`],
            }));
            await post({
              action: "scoreBid",
              bidId: selectedBid.id,
              scores,
              recommendation: values.recommendation,
              comment: values.comment,
            });
          }}
        >
          <header>
            <small>COMITÉ D’ÉVALUATION</small>
            <h3>Noter une offre</h3>
          </header>
          <div className="proc-form-fields">
            <label className="wide">
              Offre à évaluer
              <select
                value={selectedBidId}
                onChange={(event) => setSelectedBidId(event.target.value)}
                required
              >
                <option value="">Sélectionner…</option>
                {data.bids
                  .filter((row) => row.status !== "awarded")
                  .map((row) => (
                    <option key={row.id} value={row.id}>
                      {byId(data.consultations, row.consultationId)?.reference} ·{" "}
                      {byId(data.suppliers, row.supplierId)?.name}
                    </option>
                  ))}
              </select>
            </label>
            {selectedCriteria.map((criterion) => (
              <div className="proc-criterion-input wide" key={criterion.id}>
                <label>
                  {criterion.label} · {display(criterion.axis)} · {criterion.weight}%
                  <input
                    name={`score_${criterion.id}`}
                    type="number"
                    min="0"
                    max="100"
                    required
                    placeholder="0–100"
                  />
                </label>
                <label>
                  Observation
                  <input name={`comment_${criterion.id}`} />
                </label>
              </div>
            ))}
            <label>
              Recommandation
              <select name="recommendation" defaultValue="qualified">
                <option value="qualified">Qualifiée</option>
                <option value="conditional">Sous conditions</option>
                <option value="rejected">Rejetée</option>
              </select>
            </label>
            <label className="wide">
              Commentaire global
              <textarea name="comment" />
            </label>
          </div>
          <button disabled={disabled || !selectedCriteria.length}>
            Soumettre mon évaluation
          </button>
        </form>
      </div>
      <section className="proc-register">
        <header>
          <div><small>COMPILATION AUTOMATIQUE</small><h3>Classement des offres</h3></div>
          <span>70 % technique · 30 % financier par défaut</span>
        </header>
        <div className="proc-bid-grid">
          {data.bids.map((bid) => {
            const consultation = byId(data.consultations, bid.consultationId);
            const ready =
              Number(bid.evaluationCount) >=
              Number(consultation?.requiredEvaluatorCount);
            return (
              <article key={bid.id}>
                <header>
                  <div>
                    <small>{consultation?.reference}</small>
                    <h4>{byId(data.suppliers, bid.supplierId)?.name}</h4>
                  </div>
                  <strong className={scoreTone(bid.weightedScore)}>
                    {bid.weightedScore}/100
                  </strong>
                </header>
                <p>{money(bid.amountXof)} · offre {bid.offerReference || "sans référence"}</p>
                <div className="proc-score-bars">
                  <span>Technique <b>{bid.technicalAverage}</b></span>
                  <i><em style={{ width: `${Number(bid.technicalAverage)}%` }} /></i>
                  <span>Financier <b>{bid.financialAverage}</b></span>
                  <i><em style={{ width: `${Number(bid.financialAverage)}%` }} /></i>
                </div>
                <footer>
                  <State value={bid.status} />
                  <span>
                    {bid.evaluationCount}/{consultation?.requiredEvaluatorCount} évaluations
                  </span>
                  {consultation?.status !== "awarded" && (
                    <button
                      disabled={disabled || !ready}
                      onClick={() => {
                        if (
                          window.confirm(
                            "Confirmer l’attribution après vérification du classement et des avis ?",
                          )
                        ) {
                          void post({
                            action: "awardBid",
                            bidId: bid.id,
                            decisionNote:
                              "Attribution approuvée sur la base du classement multicritère compilé.",
                          });
                        }
                      }}
                    >
                      Attribuer
                    </button>
                  )}
                </footer>
              </article>
            );
          })}
          {!data.bids.length && <p className="empty">Aucune offre à évaluer.</p>}
        </div>
      </section>
    </>
  );
}

function Providers({
  data,
  post,
  disabled,
}: {
  data: ProcurementData;
  post: (payload: Record<string, unknown>) => Promise<unknown>;
  disabled: boolean;
}) {
  return (
    <>
      <div className="proc-two">
        <CardForm
          eyebrow="SURVEILLANCE DES PERFORMANCES"
          title="Évaluer ou réévaluer un partenaire"
          submitLabel="Valider l’évaluation"
          disabled={disabled}
          submit={async (values) => {
            await post({ action: "reviewSupplier", ...values });
          }}
        >
          <ProviderSelect rows={data.suppliers} />
          <label>
            Période
            <input name="period" required placeholder="2026 / S1 / Projet…" />
          </label>
          {[
            ["qualityScore", "Qualité"],
            ["deliveryScore", "Délais"],
            ["serviceScore", "Service"],
            ["complianceScore", "Conformité"],
            ["hseScore", "HSE"],
          ].map(([name, title]) => (
            <label key={name}>
              {title} /100
              <input name={name} type="number" min="0" max="100" required />
            </label>
          ))}
          <label>
            Décision
            <select name="decision" defaultValue="approved">
              <option value="approved">Qualifié</option>
              <option value="conditional">Sous conditions</option>
              <option value="improvement">Plan d’amélioration</option>
              <option value="suspended">Suspendu</option>
              <option value="rejected">Rejeté</option>
            </select>
          </label>
          <label>
            Prochaine revue
            <input name="nextReviewAt" type="date" required />
          </label>
          <label className="wide">
            Observations
            <textarea name="observations" />
          </label>
          <label className="wide">
            Plan d’amélioration
            <textarea name="improvementPlan" />
          </label>
        </CardForm>
        <CardForm
          eyebrow="INFORMATION DU PRESTATAIRE"
          title="Communiquer les exigences"
          submitLabel="Tracer la communication"
          disabled={disabled}
          submit={async (values) => {
            await post({ action: "communicateRequirements", ...values });
          }}
        >
          <ProviderSelect rows={data.suppliers} />
          <label>
            Canal
            <select name="channel" defaultValue="email">
              <option value="email">E-mail</option>
              <option value="portal">Portail</option>
              <option value="letter">Courrier</option>
              <option value="meeting">Réunion</option>
            </select>
          </label>
          <label>
            Consultation associée
            <select name="consultationId" defaultValue="">
              <option value="">Aucune</option>
              {data.consultations.map((row) => (
                <option key={row.id} value={row.id}>{row.reference}</option>
              ))}
            </select>
          </label>
          <label>
            Commande associée
            <select name="purchaseOrderId" defaultValue="">
              <option value="">Aucune</option>
              {data.purchaseOrders.map((row) => (
                <option key={row.id} value={row.id}>{row.number} · {row.title}</option>
              ))}
            </select>
          </label>
          <label className="wide">
            Objet
            <input name="subject" required placeholder="Exigences qualité, HSE et livrables" />
          </label>
          <label>
            Destinataire
            <input name="recipient" type="email" placeholder="contact@prestataire.sn" />
          </label>
          <label>
            Statut
            <select name="status" defaultValue="sent">
              <option value="sent">Transmise</option>
              <option value="acknowledged">Transmise et acceptée</option>
            </select>
          </label>
          <label className="wide">
            Exigences spécifiées
            <textarea name="requirements" required placeholder="Produit/service, compétence, contrôle, délais, documents, validation…" />
          </label>
        </CardForm>
      </div>
      <section className="proc-register">
        <header>
          <div><small>PANEL EXTERNE</small><h3>Fournisseurs et prestataires</h3></div>
          <span>{data.suppliers.length} partenaires</span>
        </header>
        <div className="proc-provider-grid">
          {data.suppliers.map((supplier) => (
            <article key={supplier.id}>
              <header>
                <div><small>{display(supplier.supplierType)}</small><h4>{supplier.name}</h4></div>
                <State value={supplier.qualificationStatus} />
              </header>
              <p>{supplier.scope || supplier.category || "Périmètre à compléter"}</p>
              <dl>
                <div><dt>Performance</dt><dd className={scoreTone(supplier.averageScore)}>{supplier.averageScore}/100</dd></div>
                <div><dt>Risque</dt><dd>{display(supplier.riskLevel)}</dd></div>
                <div><dt>Dernière revue</dt><dd>{date(supplier.lastEvaluationAt)}</dd></div>
                <div><dt>Prochaine revue</dt><dd>{date(supplier.nextEvaluationAt)}</dd></div>
              </dl>
            </article>
          ))}
          {!data.suppliers.length && <p className="empty">Ajoutez un fournisseur ou prestataire depuis le bouton Créer.</p>}
        </div>
      </section>
    </>
  );
}

function Risks({
  data,
  post,
  disabled,
}: {
  data: ProcurementData;
  post: (payload: Record<string, unknown>) => Promise<unknown>;
  disabled: boolean;
}) {
  return (
    <>
      <CardForm
        eyebrow="RISQUES D’EXTERNALISATION"
        title="Évaluer un risque fournisseur ou prestataire"
        submitLabel="Enregistrer l’analyse"
        disabled={disabled}
        submit={async (values) => {
          await post({ action: "assessRisk", ...values });
        }}
      >
        <ProviderSelect rows={data.suppliers} />
        <label>
          Catégorie
          <select name="riskCategory" defaultValue="quality">
            <option value="quality">Qualité</option>
            <option value="delivery">Délais</option>
            <option value="continuity">Continuité</option>
            <option value="hse">HSE</option>
            <option value="compliance">Conformité</option>
            <option value="financial">Financier</option>
            <option value="data">Données</option>
          </select>
        </label>
        <label className="wide">
          Processus / produit / service externalisé
          <input name="scope" required />
        </label>
        <Rating name="likelihood" label="Probabilité brute" />
        <Rating name="impact" label="Impact brut" />
        <label className="wide">
          Mesures de maîtrise
          <textarea name="controls" required placeholder="Double source, contrôle renforcé, assurance, audit…" />
        </label>
        <Rating name="residualLikelihood" label="Probabilité résiduelle" />
        <Rating name="residualImpact" label="Impact résiduel" />
        <label>
          Responsable
          <input name="owner" required />
        </label>
        <label>
          Date de revue
          <input name="reviewDate" type="date" required />
        </label>
        <label>
          Statut
          <select name="status" defaultValue="open">
            <option value="open">À traiter</option>
            <option value="controlled">Maîtrisé</option>
            <option value="accepted">Accepté</option>
          </select>
        </label>
      </CardForm>
      <section className="proc-register">
        <header>
          <div><small>CARTOGRAPHIE</small><h3>Risques liés aux prestataires externes</h3></div>
          <span>{data.risks.length} analyses</span>
        </header>
        <div className="proc-risk-grid">
          {data.risks.map((risk) => (
            <article key={risk.id}>
              <div className={`proc-risk-score ${Number(risk.residualScore) >= 15 ? "high" : Number(risk.residualScore) >= 8 ? "medium" : "low"}`}>
                <b>{risk.residualScore}</b><small>/25</small>
              </div>
              <div>
                <small>{display(risk.riskCategory)} · brut {risk.riskScore}/25</small>
                <h4>{byId(data.suppliers, risk.supplierId)?.name}</h4>
                <p>{risk.scope}</p>
                <span>{risk.controls || "Mesures à formaliser"}</span>
              </div>
              <footer><State value={risk.status} /><span>Revue {date(risk.reviewDate)}</span></footer>
            </article>
          ))}
          {!data.risks.length && <p className="empty">Aucun risque évalué.</p>}
        </div>
      </section>
    </>
  );
}

function Rating({ name, label }: { name: string; label: string }) {
  return (
    <label>
      {label}
      <select name={name} defaultValue="1">
        <option value="1">1 · Très faible</option>
        <option value="2">2 · Faible</option>
        <option value="3">3 · Modérée</option>
        <option value="4">4 · Forte</option>
        <option value="5">5 · Critique</option>
      </select>
    </label>
  );
}

function Controls({
  data,
  post,
  disabled,
}: {
  data: ProcurementData;
  post: (payload: Record<string, unknown>) => Promise<unknown>;
  disabled: boolean;
}) {
  return (
    <>
      <CardForm
        eyebrow="VÉRIFICATION FOURNITURE / PRESTATION"
        title="Enregistrer un contrôle de conformité"
        submitLabel="Signer le contrôle"
        disabled={disabled}
        submit={async (values) => {
          await post({ action: "checkConformity", ...values });
        }}
      >
        <ProviderSelect rows={data.suppliers} />
        <label>
          Commande associée
          <select name="purchaseOrderId" defaultValue="">
            <option value="">Hors commande</option>
            {data.purchaseOrders.map((row) => (
              <option key={row.id} value={row.id}>{row.number} · {row.title}</option>
            ))}
          </select>
        </label>
        <label>
          Type de contrôle
          <select name="checkType" defaultValue="delivery">
            <option value="delivery">À la livraison</option>
            <option value="service">Après prestation</option>
            <option value="audit">Audit prestataire</option>
          </select>
        </label>
        <label>
          Résultat
          <select name="conformityStatus" defaultValue="accepted">
            <option value="accepted">Conforme</option>
            <option value="accepted_with_reservations">Conforme avec réserves</option>
            <option value="rejected">Non conforme / rejeté</option>
          </select>
        </label>
        <label>
          Contrôleur
          <input name="inspector" required />
        </label>
        <label>
          Date du contrôle
          <input name="checkDate" type="date" required />
        </label>
        <label className="wide">
          Critères vérifiés
          <textarea name="criteria" required placeholder="Quantité, conformité technique, état, délais, documents, compétence…" />
        </label>
        <label className="wide">
          Observations
          <textarea name="observations" />
        </label>
        <label className="wide">
          Action en cas de non-conformité
          <textarea name="nonconformityAction" placeholder="Réserve, remplacement, reprise, avoir, action corrective…" />
        </label>
      </CardForm>
      <section className="proc-register">
        <header>
          <div><small>CONTRÔLES ET TRANSMISSIONS</small><h3>Traçabilité des fournitures externes</h3></div>
          <span>{data.checks.length} contrôles · {data.communications.length} communications</span>
        </header>
        <div className="proc-control-list">
          {data.checks.map((check) => (
            <article key={`check-${check.id}`}>
              <span className="proc-control-icon">✓</span>
              <div>
                <small>{display(check.checkType)} · {date(check.checkDate)}</small>
                <h4>{byId(data.suppliers, check.supplierId)?.name}</h4>
                <p>{check.criteria}</p>
              </div>
              <State value={check.conformityStatus} />
            </article>
          ))}
          {data.communications.map((communication) => (
            <article key={`communication-${communication.id}`}>
              <span className="proc-control-icon">→</span>
              <div>
                <small>{display(communication.channel)} · {date(communication.communicatedAt)}</small>
                <h4>{communication.subject}</h4>
                <p>{byId(data.suppliers, communication.supplierId)?.name} · {communication.recipient}</p>
              </div>
              {communication.status === "sent" ? (
                <button
                  disabled={disabled}
                  onClick={() =>
                    void post({
                      action: "acknowledgeRequirements",
                      communicationId: communication.id,
                    })
                  }
                >
                  Accuser réception
                </button>
              ) : (
                <State value={communication.status} />
              )}
            </article>
          ))}
          {!data.checks.length && !data.communications.length && (
            <p className="empty">Aucun contrôle ou envoi enregistré.</p>
          )}
        </div>
      </section>
    </>
  );
}

function Evidence({
  data,
  post,
  upload,
  disabled,
}: {
  data: ProcurementData;
  post: (payload: Record<string, unknown>) => Promise<unknown>;
  upload: (evidenceId: number, file: File) => Promise<void>;
  disabled: boolean;
}) {
  return (
    <>
      <CardForm
        eyebrow="INFORMATIONS DOCUMENTÉES"
        title="Créer une entrée au dossier de preuves"
        submitLabel="Créer l’entrée documentaire"
        disabled={disabled}
        submit={async (values) => {
          const [entityType, entityId] = String(values.target || "").split(":");
          await post({
            action: "createEvidence",
            ...values,
            entityType,
            entityId,
          });
        }}
      >
        <label>
          Type de preuve
          <select name="recordType" defaultValue="control_report">
            <option value="control_report">Rapport de contrôle</option>
            <option value="audit_report">Rapport d’audit</option>
            <option value="annual_evaluation">Évaluation annuelle</option>
            <option value="risk_assessment">Analyse de risques</option>
            <option value="requirements">Exigences communiquées</option>
            <option value="offer">Offre reçue</option>
            <option value="award_decision">Décision d’attribution</option>
            <option value="other">Autre</option>
          </select>
        </label>
        <label className="wide">
          Objet rattaché
          <select name="target" required defaultValue="">
            <option value="">Sélectionner la source de la preuve…</option>
            <optgroup label="Prestataires">
              {data.suppliers.map((row) => (
                <option key={`supplier-${row.id}`} value={`supplier:${row.id}`}>
                  {row.name}
                </option>
              ))}
            </optgroup>
            <optgroup label="Consultations">
              {data.consultations.map((row) => (
                <option key={`consultation-${row.id}`} value={`consultation:${row.id}`}>
                  {row.reference} · {row.title}
                </option>
              ))}
            </optgroup>
            <optgroup label="Commandes">
              {data.purchaseOrders.map((row) => (
                <option key={`order-${row.id}`} value={`order:${row.id}`}>
                  {row.number} · {row.title}
                </option>
              ))}
            </optgroup>
            <optgroup label="Contrôles">
              {data.checks.map((row) => (
                <option key={`check-${row.id}`} value={`check:${row.id}`}>
                  Contrôle #{row.id} · {byId(data.suppliers, row.supplierId)?.name}
                </option>
              ))}
            </optgroup>
            <optgroup label="Analyses de risques">
              {data.risks.map((row) => (
                <option key={`risk-${row.id}`} value={`risk:${row.id}`}>
                  Risque #{row.id} · {byId(data.suppliers, row.supplierId)?.name}
                </option>
              ))}
            </optgroup>
            <optgroup label="Évaluations périodiques">
              {data.reviews.map((row) => (
                <option key={`review-${row.id}`} value={`review:${row.id}`}>
                  Évaluation {row.period} · {byId(data.suppliers, row.supplierId)?.name}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
        <label className="wide">
          Titre
          <input name="title" required />
        </label>
        <label>
          Référence documentaire
          <input name="documentReference" />
        </label>
        <label>
          Conserver jusqu’au
          <input name="retentionUntil" type="date" required />
        </label>
      </CardForm>
      <section className="proc-register">
        <header>
          <div><small>DOSSIER ISO 9001 §8.4</small><h3>Preuves conservées</h3></div>
          <span>{data.evidence.length} entrées · {data.evidenceFiles.length} fichiers</span>
        </header>
        <div className="proc-evidence-grid">
          {data.evidence.map((evidence) => {
            const files = data.evidenceFiles.filter(
              (file) => file.entityId === evidence.id,
            );
            return (
              <article key={evidence.id}>
                <header>
                  <div><small>{display(evidence.recordType)}</small><h4>{evidence.title}</h4></div>
                  <State value={evidence.status} />
                </header>
                <p>
                  Réf. {evidence.documentReference || "interne"} · conservation
                  jusqu’au {date(evidence.retentionUntil)}
                </p>
                <ul>
                  {files.map((file) => (
                    <li key={file.id}>
                      <a href={String(file.url)} target="_blank" rel="noreferrer">
                        {file.filename}
                      </a>
                      <span>{Math.round(Number(file.size) / 1024)} Ko</span>
                    </li>
                  ))}
                </ul>
                <label className="proc-upload">
                  <span>{files.length ? "Ajouter un fichier" : "Joindre la preuve"}</span>
                  <input
                    type="file"
                    disabled={disabled}
                    accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.jpg,.jpeg,.png"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) void upload(evidence.id, file);
                    }}
                  />
                </label>
              </article>
            );
          })}
          {!data.evidence.length && <p className="empty">Aucune preuve enregistrée.</p>}
        </div>
      </section>
    </>
  );
}

function Orders({ data }: { data: ProcurementData }) {
  return (
    <section className="proc-register">
      <header>
        <div><small>ENGAGEMENTS</small><h3>Commandes de produits et services</h3></div>
        <span>{money(data.purchaseOrders.reduce((sum, row) => sum + Number(row.totalXof || 0), 0))}</span>
      </header>
      <div className="proc-table-wrap">
        <table>
          <thead><tr><th>Commande</th><th>Partenaire</th><th>Type</th><th>Exigences</th><th>Contrôle</th><th>Statut</th></tr></thead>
          <tbody>
            {data.purchaseOrders.map((order) => (
              <tr key={order.id}>
                <td><b>{order.number}</b><small>{order.title} · {money(order.totalXof)}</small></td>
                <td>{byId(data.suppliers, order.supplierId)?.name}</td>
                <td>{display(order.orderType)}</td>
                <td><b>{order.specifications ? "Spécifiées" : "À compléter"}</b><small>{order.requirementsCommunicatedAt ? `Transmises le ${date(order.requirementsCommunicatedAt)}` : "Envoi non tracé"}</small></td>
                <td>{data.checks.filter((check) => check.purchaseOrderId === order.id).length}</td>
                <td><State value={order.status} /></td>
              </tr>
            ))}
            {!data.purchaseOrders.length && <tr><td colSpan={6} className="empty">Aucune commande fournisseur.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function State({ value }: { value: unknown }) {
  return (
    <span className={`proc-state ${String(value || "").replaceAll("_", "-")}`}>
      {display(value)}
    </span>
  );
}
