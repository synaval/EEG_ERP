"use client";

import { type CSSProperties, useMemo, useState } from "react";

type Standard = {
  id: string;
  reference: string;
  requested: string;
  title: string;
  edition: string;
  status: "current" | "revision" | "superseded";
  score: number;
  source: string;
  covered: string[];
  gaps: string[];
  note?: string;
};

const standards: Standard[] = [
  {
    id: "iso-55001",
    reference: "ISO 55001:2024",
    requested: "ISO 55001:2024",
    title: "Management d’actifs",
    edition: "Édition 2 · juillet 2024",
    status: "current",
    score: 72,
    source: "https://www.iso.org/standard/83054.html",
    covered: [
      "Référentiel et arborescence des actifs",
      "Cycle de maintenance, risques, coûts et KPI",
      "Rôles, journal d’audit et données tenantisées",
    ],
    gaps: [
      "Politique, objectifs et plan stratégique de gestion d’actifs",
      "Décisions documentées selon valeur, risque et cycle de vie",
      "Revue de direction et évaluation formelle du système",
    ],
  },
  {
    id: "fd-x07-014",
    reference: "FD X07-014:2006",
    requested: "FD X 07-014",
    title: "Optimisation des intervalles de confirmation",
    edition: "Novembre 2006 · en vigueur",
    status: "current",
    score: 42,
    source:
      "https://www.boutique.afnor.org/fr-fr/norme/fd-x07014/metrologie-optimisation-des-intervalles-de-confirmation-metrologique-des-eq/fa102449/28481",
    covered: [
      "Périodicités, échéancier et historique des équipements",
      "Maintenance conditionnelle et alertes",
    ],
    gaps: [
      "Analyse de dérive et historique des résultats métrologiques",
      "Méthodes de calcul et justification économique des intervalles",
      "Workflow d’approbation de la périodicité recommandée",
    ],
  },
  {
    id: "ilac-g24",
    reference: "ILAC-G24:2022 / OIML D 10:2022",
    requested: "ILAC_G24_2022",
    title: "Intervalles de réétalonnage",
    edition: "Édition 2022",
    status: "current",
    score: 45,
    source:
      "https://ilac.org/publications-and-resources/ilac-guidance-series/",
    covered: [
      "Planification et rappels de réétalonnage",
      "Criticité, état et historique de maintenance",
    ],
    gaps: [
      "Sélection initiale documentée selon le risque d’usage",
      "Révision dynamique fondée sur résultats et dérives",
      "Indicateurs hors tolérance et efficacité des intervalles",
    ],
  },
  {
    id: "iso-6789",
    reference: "ISO 6789-1:2017",
    requested: "ISO 6789-1-2017",
    title: "Clés dynamométriques",
    edition: "Édition 1 · février 2017",
    status: "revision",
    score: 28,
    source: "https://www.iso.org/standard/62549.html",
    note:
      "La version 2017 reste publiée, mais l’ISO indique qu’elle doit être révisée. Les certificats d’étalonnage relèvent de la partie 2.",
    covered: [
      "Fiche équipement, identification, documents et checklist",
      "Traçabilité des interventions et statuts de conformité",
    ],
    gaps: [
      "Types/classes et séquences d’essais propres aux outils de couple",
      "Calcul automatique des erreurs et critères de conformité",
      "Déclaration de conformité et rapport spécialisé",
    ],
  },
  {
    id: "iso-7500",
    reference: "ISO 7500-1:2018",
    requested: "ISO 7500-1-2018",
    title: "Machines de force",
    edition: "Édition 5 · février 2018",
    status: "revision",
    score: 30,
    source: "https://www.iso.org/standard/72572.html",
    note:
      "L’édition 2018 reste publiée avec le statut ISO « à réviser ».",
    covered: [
      "Fiche machine, contrôles planifiés et pièces justificatives",
      "Non-conformités, actions et historique d’intervention",
    ],
    gaps: [
      "Points de force, séries croissantes/décroissantes et accessoires",
      "Erreurs de justesse, répétabilité, réversibilité et résolution",
      "Classement automatique et certificat de vérification",
    ],
  },
  {
    id: "lab-gta-95",
    reference: "LAB GTA 95 · Révision 02",
    requested: "LAB-GTA-95",
    title: "Instruments de pesage non automatiques",
    edition: "Révision 02 · décembre 2022",
    status: "current",
    score: 26,
    source: "https://tools.cofrac.fr/documentation/lab-gta-95",
    covered: [
      "Identification, échéancier, documents et traçabilité générale",
      "Gestion des écarts et actions correctives",
    ],
    gaps: [
      "Essais d’excentration, répétabilité, justesse et mobilité",
      "Masses étalons, conditions ambiantes et chaîne de traçabilité",
      "Budget d’incertitude et rapport conforme au guide COFRAC",
    ],
  },
  {
    id: "iso-8655",
    reference: "ISO 8655-2:2022",
    requested: "ISO 8655-2:2002",
    title: "Pipettes à piston",
    edition: "Édition 2 · avril 2022",
    status: "superseded",
    score: 30,
    source: "https://www.iso.org/standard/68797.html",
    note:
      "La référence 2002 demandée est retirée et remplacée par ISO 8655-2:2022.",
    covered: [
      "Identification, marquage documentaire et périodicité",
      "Checklists, statuts et certificats en pièces jointes",
    ],
    gaps: [
      "Types A/D, canaux, plages et pointes associées",
      "Erreurs maximales admissibles et décision de conformité",
      "Protocole gravimétrique lié à ISO 8655-6:2022",
    ],
  },
  {
    id: "iso-10012",
    reference: "NF EN ISO 10012:2026",
    requested: "NF EN ISO 10012",
    title: "Système de management de la mesure",
    edition: "Édition février 2026",
    status: "superseded",
    score: 58,
    source:
      "https://www.boutique.afnor.org/en-gb/standard/nf-en-iso-10012/quality-management-requirements-for-measurement-management-systems/fa206471/465924",
    note:
      "L’édition 2026 remplace NF EN ISO 10012:2003, désormais annulée.",
    covered: [
      "Parc, rôles, documents, audit, actions et amélioration",
      "Planification, alertes et protection des données par tenant",
    ],
    gaps: [
      "Exigences métrologiques et confirmation de chaque équipement",
      "Maîtrise des processus de mesure, incertitudes et traçabilité",
      "Compétences, logiciels de mesure et revue du système",
    ],
  },
];

const roadmap = [
  {
    lot: "LOT 1",
    title: "Socle métrologique",
    target: "65%",
    items: [
      "Événement d’étalonnage avec résultats avant/après réglage",
      "Étalons, certificats, raccordement et conditions ambiantes",
      "Budget d’incertitude et règle de décision configurable",
    ],
  },
  {
    lot: "LOT 2",
    title: "Intervalles dynamiques",
    target: "78%",
    items: [
      "Historique des dérives et résultats hors tolérance",
      "Méthodes FD X07-014 et ILAC-G24 documentées",
      "Recommandation, approbation et replanification automatique",
    ],
  },
  {
    lot: "LOT 3",
    title: "Protocoles spécialisés",
    target: "90%",
    items: [
      "Couple, force, pesage et micropipettes",
      "Formules, tolérances, classes et verdict automatique",
      "Rapports signés et export du dossier de preuve",
    ],
  },
  {
    lot: "LOT 4",
    title: "Gouvernance & audit",
    target: "100%",
    items: [
      "Politique, objectifs, SAMP et risques/opportunités",
      "Compétences, revues de direction et audits internes",
      "Veille normative, analyse d’impact et plan de transition",
    ],
  },
];

const state = {
  current: { label: "Édition en vigueur", tone: "current" },
  revision: { label: "En vigueur · révision annoncée", tone: "revision" },
  superseded: { label: "Référence demandée remplacée", tone: "superseded" },
};

export default function StandardsCompliance({
  query,
  tenantMode,
}: {
  query: string;
  tenantMode: boolean;
}) {
  const [selectedId, setSelectedId] = useState(standards[0].id);
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return standards;
    return standards.filter((standard) =>
      [
        standard.reference,
        standard.requested,
        standard.title,
        standard.edition,
      ].some((value) => value.toLowerCase().includes(needle)),
    );
  }, [query]);
  const selected =
    standards.find((standard) => standard.id === selectedId) || visible[0];
  const overall = Math.round(
    standards.reduce((sum, standard) => sum + standard.score, 0) /
      standards.length,
  );
  const outdated = standards.filter(
    (standard) => standard.status === "superseded",
  ).length;
  const revision = standards.filter(
    (standard) => standard.status === "revision",
  ).length;

  return (
    <div className="standards-console">
      <section className="standards-hero">
        <div
          className="standards-score"
          style={{ "--standard-score": `${overall * 3.6}deg` } as CSSProperties}
        >
          <div><strong>{overall}%</strong><span>COUVERTURE LOGICIELLE</span></div>
        </div>
        <div>
          <small>REVUE NORMATIVE · 25 JUILLET 2026</small>
          <h2>La plateforme soutient la conformité, mais ne couvre pas encore toutes les exigences métrologiques</h2>
          <p>
            Le socle GMAO, qualité et traçabilité est opérationnel. Les calculs
            métrologiques, protocoles d’étalonnage spécialisés et éléments de
            gouvernance restent à compléter avant de pouvoir constituer un
            dossier d’audit exhaustif.
          </p>
          <div className="standards-facts">
            <span><b>8</b> référentiels contrôlés</span>
            <span><b>{outdated}</b> références à actualiser</span>
            <span><b>{revision}</b> éditions sous surveillance</span>
          </div>
        </div>
        <aside>
          <b>{tenantMode ? "TENANT ACTIF" : "HUB EEG"}</b>
          <span>
            {tenantMode
              ? "La matrice s’applique au périmètre du tenant sélectionné."
              : "Vue consolidée du référentiel commun à tous les tenants."}
          </span>
        </aside>
      </section>

      <section className="standards-disclaimer">
        <span>!</span>
        <p>
          <b>Point de conformité :</b> la présence d’une fonctionnalité ne
          prouve pas qu’une organisation satisfait une norme. Les procédures,
          compétences, résultats, incertitudes et preuves doivent être
          renseignés puis évalués par les personnes compétentes et, le cas
          échéant, par l’organisme d’accréditation ou de certification.
        </p>
      </section>

      <div className="standards-layout">
        <section className="standards-list">
          <header><small>RÉFÉRENTIELS</small><h3>Versions applicables</h3></header>
          <div>
            {visible.map((standard) => {
              const status = state[standard.status];
              return (
                <button
                  key={standard.id}
                  className={selected?.id === standard.id ? "active" : ""}
                  onClick={() => setSelectedId(standard.id)}
                >
                  <span className={`standard-state ${status.tone}`}>
                    {status.label}
                  </span>
                  <b>{standard.reference}</b>
                  <small>{standard.title}</small>
                  <i><span style={{ width: `${standard.score}%` }} /></i>
                  <strong>{standard.score}%</strong>
                </button>
              );
            })}
            {!visible.length && (
              <p>Aucun référentiel ne correspond à la recherche.</p>
            )}
          </div>
        </section>

        {selected && (
          <section className="standard-detail">
            <header>
              <div>
                <small>{selected.edition}</small>
                <h3>{selected.reference}</h3>
                <p>{selected.title}</p>
              </div>
              <a href={selected.source} target="_blank" rel="noreferrer">
                Source officielle ↗
              </a>
            </header>
            {selected.note && <div className="standard-version-note">{selected.note}</div>}
            <div className="standard-detail-grid">
              <div>
                <small>DÉJÀ SUPPORTÉ</small>
                <ul className="standard-covered">
                  {selected.covered.map((item) => <li key={item}>{item}</li>)}
                </ul>
              </div>
              <div>
                <small>ÉCARTS À TRAITER</small>
                <ul className="standard-gaps">
                  {selected.gaps.map((item) => <li key={item}>{item}</li>)}
                </ul>
              </div>
            </div>
            <footer>
              <span>Référence saisie</span>
              <b>{selected.requested}</b>
              <span>Référence pilotée</span>
              <b>{selected.reference}</b>
            </footer>
          </section>
        )}
      </div>

      <section className="standards-matrix">
        <header>
          <div><small>COUVERTURE TRANSVERSE</small><h3>Ce que le logiciel prouve déjà — et ce qu’il doit encore calculer</h3></div>
          <span>Évaluation fonctionnelle, non certificat de conformité</span>
        </header>
        <div>
          <article><b>✓</b><h4>Traçabilité opérationnelle</h4><p>Actifs, QR/RFID, documents, interventions, historiques, notifications et journal d’audit.</p></article>
          <article><b>✓</b><h4>Maintenance & qualité</h4><p>Plans, échéances, pannes, inspections, non-conformités, responsables et actions correctives.</p></article>
          <article className="partial"><b>◐</b><h4>Management de la mesure</h4><p>Le cadre existe, mais la confirmation métrologique, les compétences et la revue des processus restent à structurer.</p></article>
          <article className="missing"><b>×</b><h4>Calculs métrologiques</h4><p>Incertitudes, dérives, erreurs, classes, règles de décision et protocoles spécialisés ne sont pas encore automatisés.</p></article>
        </div>
      </section>

      <section className="standards-roadmap">
        <header>
          <div><small>PLAN DE COMPLÉTUDE</small><h3>Quatre lots pour atteindre une couverture logicielle auditable</h3></div>
          <span>La validation métier reste indispensable</span>
        </header>
        <div>
          {roadmap.map((phase) => (
            <article key={phase.lot}>
              <header><span>{phase.lot}</span><b>{phase.target}</b></header>
              <h4>{phase.title}</h4>
              <ul>{phase.items.map((item) => <li key={item}>{item}</li>)}</ul>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
