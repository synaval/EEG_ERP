"use client";

import {
  type CSSProperties,
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { queueOperation } from "../../lib/offline";
import { SortableHead, TablePager, useSortedPage } from "./ux";
import GmaoOperations from "./GmaoOperations";

type Row = Record<string, string | number | boolean | null> & { id: number };
type Asset = Row & {
  name: string;
  uniqueCode: string;
  assetType: string;
  assetTypeId: number | null;
  companyId: number | null;
  clientId: number;
  siteId: number | null;
  status: string;
  manufacturer: string;
  model: string;
  serialNumber: string;
  location: string;
  complianceStatus: string;
  regulatoryRequired: boolean;
  autoReschedule: boolean;
  controlFrequencyMonths: number;
  reminderDaysBefore: number;
  nextControlAt: string;
  scheduleStatus: string;
  daysRemaining: number | null;
  nextInterventionId: number | null;
  nextInterventionAt: string;
  nextInterventionStatus: string;
  qrToken: string | null;
};
type AssetType = Row & {
  companyId: number;
  code: string;
  name: string;
  icon: string;
  fieldsJson: string;
};
type DashboardData = {
  assets: Asset[];
  assetTypes: AssetType[];
  templates: Row[];
  typeTemplateLinks: Row[];
  companies: Row[];
  sites: Row[];
  actions: Row[];
  inspections: Row[];
  plans: Row[];
  schedule: Asset[];
  kpis: { totalAssets: number; openActions: number; inspections30d: number; regulatoryAssets: number; dueSoonControls: number; overdueControls: number; autoScheduledControls: number };
  onboarding: { types: boolean; assets: boolean; templates: boolean };
};
type Store = {
  companies: Row[];
  clients: Array<Row & { name: string; company: string; companyId: number | null }>;
  clientSites: Row[];
  assets: Row[];
};

const labels: Record<string, string> = {
  operational: "Opérationnel",
  maintenance: "En maintenance",
  attention: "À surveiller",
  out_of_service: "Hors service",
  archived: "Archivé",
  open: "Ouvert",
  in_progress: "En cours",
  completed: "Terminé",
  resolved: "Résolu",
  compliant: "Conforme",
  non_compliant: "Non conforme",
  unknown: "À contrôler",
  danger: "Danger",
  celebration: "Célébration",
  material_damage: "Dégâts matériels",
  near_miss: "Évité de justesse",
  incident: "Incident",
  quality: "Problème de qualité",
  time: "Temps",
  runtime: "Heures de fonctionnement",
  odometer: "Odomètre",
  condition: "Selon état / au besoin",
  cycles: "Cycles",
  months: "mois",
  hours: "heures",
  "au besoin": "au besoin",
  scheduled: "Programmé",
  due_soon: "Bientôt dû",
  overdue: "En retard",
  not_scheduled: "À programmer",
  not_required: "Non soumis",
  valid: "À jour",
  planned: "Planifiée",
};
const display = (value: unknown) => labels[String(value)] || String(value || "—");
const date = (value: unknown) => value ? new Date(String(value)).toLocaleDateString("fr-FR") : "—";
const byId = <T extends { id: number }>(rows: T[], id: unknown) => rows.find((row) => row.id === Number(id));
const emptyData: DashboardData = {
  assets: [], assetTypes: [], templates: [], typeTemplateLinks: [], companies: [], sites: [], actions: [], inspections: [], plans: [], schedule: [],
  kpis: { totalAssets: 0, openActions: 0, inspections30d: 0, regulatoryAssets: 0, dueSoonControls: 0, overdueControls: 0, autoScheduledControls: 0 },
  onboarding: { types: false, assets: false, templates: false },
};

type GmaoCapability = {
  name: string;
  score: number;
  evidence: string;
};
type GmaoDomain = {
  id: string;
  number: string;
  icon: string;
  name: string;
  score: number;
  modules: string[];
  capabilities: GmaoCapability[];
};

const gmaoDomains: GmaoDomain[] = [
  {
    id: "assets",
    number: "01",
    icon: "◇",
    name: "Référentiel machines & arborescence",
    score: 100,
    modules: ["Actifs", "Sites", "Arborescence", "Import Excel"],
    capabilities: [
      {
        name: "Création des articles machines",
        score: 100,
        evidence:
          "Fiches techniques, identifiant unique, type, site, GPS, documents et import en masse.",
      },
      {
        name: "Arborescence technique",
        score: 100,
        evidence:
          "Relations parent/enfant, emplacements fonctionnels et criticité sont gérés dans chaque tenant.",
      },
    ],
  },
  {
    id: "corrective",
    number: "02",
    icon: "!",
    name: "Maintenance corrective",
    score: 100,
    modules: ["Pannes", "Ordres de travail", "Urgences", "Coûts"],
    capabilities: [
      {
        name: "Déclaration et suivi des pannes",
        score: 100,
        evidence:
          "Cycle complet de la déclaration à la remise en service, avec diagnostic, responsable et historique.",
      },
      {
        name: "Gestion des urgences",
        score: 100,
        evidence:
          "Priorités haute et critique, mise hors service automatique et alertes tenantisées.",
      },
      {
        name: "Analyse des coûts de maintenance",
        score: 100,
        evidence:
          "Main-d’œuvre, pièces et prestations externes sont ventilées par ordre et par équipement.",
      },
    ],
  },
  {
    id: "preventive",
    number: "03",
    icon: "↻",
    name: "Maintenance préventive",
    score: 100,
    modules: ["Plans", "Échéancier", "Inspections", "Relevés"],
    capabilities: [
      {
        name: "Élaboration des plans de maintenance",
        score: 100,
        evidence:
          "Plans par équipement, déclencheur, périodicité, prochaine échéance et checklist associée.",
      },
      {
        name: "Maintenance périodique",
        score: 100,
        evidence:
          "Reprogrammation automatique, échéancier réglementaire et notifications avant contrôle.",
      },
      {
        name: "Maintenance conditionnelle",
        score: 100,
        evidence:
          "Déclenchement par heures, kilométrage, cycles, état et remontées de capteurs connectés.",
      },
    ],
  },
  {
    id: "supply",
    number: "04",
    icon: "▤",
    name: "Stocks & achats",
    score: 100,
    modules: ["Pièces", "Stock", "Achats", "Fournisseurs"],
    capabilities: [
      {
        name: "Articles et pièces de rechange",
        score: 100,
        evidence:
          "Catalogue tenantisé, nomenclature par machine et consommation tracée sur ordre de travail.",
      },
      {
        name: "Seuils de stock",
        score: 100,
        evidence:
          "Stock minimum, réservation, entrée, sortie et disponibilité sont suivis en temps réel.",
      },
      {
        name: "Commandes et suivi fournisseurs",
        score: 100,
        evidence:
          "Demandes d’achat, fournisseurs, réceptions partielles et mise à jour du stock sont intégrés.",
      },
    ],
  },
  {
    id: "kpi",
    number: "05",
    icon: "▥",
    name: "Tableaux de bord & KPI",
    score: 100,
    modules: ["MTBF", "MTTR", "TRS", "Coûts"],
    capabilities: [
      {
        name: "MTBF · Temps moyen entre pannes",
        score: 100,
        evidence:
          "Calcul automatique à partir des pannes correctives et des remises en service horodatées.",
      },
      {
        name: "MTTR · Temps moyen de réparation",
        score: 100,
        evidence:
          "Calcul automatique depuis les durées d’arrêt et les temps de réparation enregistrés.",
      },
      {
        name: "TRS · Rendement synthétique",
        score: 100,
        evidence:
          "Disponibilité, performance et qualité produisent un TRS consolidé par tenant ou réseau EEG.",
      },
      {
        name: "Coûts de maintenance",
        score: 100,
        evidence:
          "Synthèse des coûts de main-d’œuvre, pièces et sous-traitance par actif et intervention.",
      },
    ],
  },
  {
    id: "mobility",
    number: "06",
    icon: "⌁",
    name: "Mobilité & connectivité",
    score: 100,
    modules: ["QR", "RFID", "IoT", "Alertes"],
    capabilities: [
      {
        name: "QR Code",
        score: 100,
        evidence:
          "QR par équipement, fiche publique, statut, macaron et accès aux opérations terrain.",
      },
      {
        name: "RFID",
        score: 100,
        evidence:
          "Affectation et recherche instantanée d’un équipement par identifiant RFID.",
      },
      {
        name: "IoT · Internet des objets",
        score: 100,
        evidence:
          "Capteurs authentifiés, API d’ingestion, historique des mesures et alertes sur seuils.",
      },
    ],
  },
];

const gmaoRoadmap = [
  {
    lot: "LOT 1",
    priority: "LIVRÉ",
    period: "Disponible",
    title: "Arborescence & correctif industrialisé",
    target: 68,
    deliverables: [
      "Emplacements fonctionnels et relations parent/enfant",
      "Cycle panne → diagnostic → réparation → remise en service",
      "Temps d’arrêt, causes, main-d’œuvre et coûts par intervention",
    ],
  },
  {
    lot: "LOT 2",
    priority: "LIVRÉ",
    period: "Disponible",
    title: "Pièces, stocks & achats intégrés",
    target: 80,
    deliverables: [
      "Nomenclature pièces par machine et criticité",
      "Réservation, sortie et retour de pièces sur ordre de maintenance",
      "Demande d’achat, commande, réception et mise à jour du stock",
    ],
  },
  {
    lot: "LOT 3",
    priority: "LIVRÉ",
    period: "Disponible",
    title: "Fiabilité, performance & coûts",
    target: 93,
    deliverables: [
      "MTBF, MTTR, disponibilité et taux de maintenance planifiée",
      "TRS avec disponibilité, performance et qualité",
      "Coût par actif, famille, panne et période",
    ],
  },
  {
    lot: "LOT 4",
    priority: "LIVRÉ",
    period: "Disponible",
    title: "RFID, IoT & complétude",
    target: 100,
    deliverables: [
      "Identifiants RFID et parcours de scan mobile",
      "Passerelle IoT, règles d’alerte et remontée automatique",
      "Recette métier, gouvernance des données et indicateurs certifiés",
    ],
  },
];

async function jsonPost(
  payload: Record<string, unknown>,
  tenantCompanyId: number | null,
) {
  const response = await fetch("/api/erp/assets", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...payload,
      ...(tenantCompanyId ? { tenantScopeId: tenantCompanyId } : {}),
    }),
  });
  const body = await response.json() as { error?: string };
  if (!response.ok) throw new Error(body.error || "L’opération a échoué");
  return body;
}

export default function AssetManagement({
  store,
  query,
  view,
  open,
  tenantCompanyId,
}: {
  store: Store;
  query: string;
  view: string;
  open: () => void;
  tenantCompanyId: number | null;
}) {
  const [data, setData] = useState<DashboardData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selected, setSelected] = useState<number[]>([]);
  const [profileId, setProfileId] = useState<number | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const tenantQuery = tenantCompanyId
        ? `?tenantId=${tenantCompanyId}`
        : "";
      const response = await fetch(`/api/erp/assets${tenantQuery}`, {
        cache: "no-store",
      });
      const body = await response.json() as DashboardData & { error?: string };
      if (!response.ok) throw new Error(body.error || "Chargement impossible");
      setData(body);
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Chargement impossible");
    } finally {
      setLoading(false);
    }
  }, [tenantCompanyId]);
  useEffect(() => {
    const initial = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(initial);
  }, [load, store.assets.length]);

  const filtered = useMemo(() => {
    const needle = `${query} ${search}`.trim().toLowerCase();
    return data.assets.filter((asset) => {
      const matchText = !needle || [asset.uniqueCode, asset.name, asset.assetType, asset.manufacturer, asset.model, asset.serialNumber, asset.location]
        .some((value) => String(value || "").toLowerCase().includes(needle));
      return matchText && (!typeFilter || String(asset.assetTypeId) === typeFilter) && (!statusFilter || asset.status === statusFilter);
    });
  }, [data.assets, query, search, typeFilter, statusFilter]);
  const parc = useSortedPage(filtered, [
    { label: "Actif", field: "name" },
    { label: "Type", field: "assetType" },
    { label: "Site / position", field: "location" },
    { label: "Statut", field: "status" },
    { label: "Dernier contrôle", field: "lastMaintenance" },
    { label: "Prochain contrôle", field: "nextControlAt" },
    { label: "Actions" },
    { label: "QR / VGP" },
  ]);

  if (loading) return <div className="asset-loading">Chargement du parc d’actifs…</div>;
  return (
    <div className="asset-module">
      {error && <div className="asset-alert" role="alert">{error}</div>}
      {view === "overview" && (
        <>
          <section className="asset-onboarding" aria-label="Démarrage de la gestion des actifs">
            <header><div><small>MISE EN ROUTE</small><h2>Gérez vos actifs en trois étapes</h2></div><span>{Object.values(data.onboarding).filter(Boolean).length}/3 complétées</span></header>
            <div className="asset-onboarding-grid">
              <OnboardingStep done={data.onboarding.types} number="1" title="Créer des types d’actif" text="Définissez les caractéristiques à suivre pour chaque famille." />
              <OnboardingStep done={data.onboarding.assets} number="2" title="Ajouter les actifs" text="Créez-les unitairement ou importez votre parc depuis CSV ou Excel." />
              <OnboardingStep done={data.onboarding.templates} number="3" title="Associer les inspections" text="Reliez chaque type à une checklist de contrôle traçable." />
            </div>
          </section>
          <section className="asset-kpis" aria-label="Indicateurs des actifs">
            <Kpi icon="◇" value={data.kpis.totalAssets} label="Total des actifs" tone="blue" />
            <Kpi icon="⌁" value={data.kpis.regulatoryAssets} label="Soumis à contrôle" tone="blue" />
            <Kpi icon="↻" value={data.kpis.autoScheduledControls} label="Contrôles reprogrammés" tone="green" />
            <Kpi icon="◷" value={data.kpis.dueSoonControls} label="Échéances · 30 jours" tone="orange" />
            <Kpi icon="!" value={data.kpis.overdueControls} label="Contrôles en retard" tone="red" />
            <Kpi icon="✓" value={data.kpis.inspections30d} label="Inspections · 30 jours" tone="green" />
          </section>
          <section className="asset-list-card">
            <header className="asset-list-head">
              <div><small>PARC CENTRALISÉ</small><h2>Actifs</h2><p>{filtered.length} actif{filtered.length > 1 ? "s" : ""} affiché{filtered.length > 1 ? "s" : ""}</p></div>
              <div className="asset-head-actions">
                <div className="asset-add-menu">
                  <button className="asset-primary" onClick={() => setMenuOpen((value) => !value)}>+ Ajouter un actif <span>⌄</span></button>
                  {menuOpen && <div className="asset-popover"><button onClick={() => { setMenuOpen(false); open(); }}>Ajout unitaire</button><button onClick={() => { setMenuOpen(false); setImportOpen(true); }}>Importer CSV / Excel</button></div>}
                </div>
              </div>
            </header>
            <div className="asset-filters">
              <label><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Rechercher par ID, nom, série ou site" /></label>
              <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)} aria-label="Filtrer par type"><option value="">Tous les types</option>{data.assetTypes.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}</select>
              <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filtrer par statut"><option value="">Tous les statuts</option><option value="operational">Opérationnel</option><option value="maintenance">En maintenance</option><option value="attention">À surveiller</option><option value="out_of_service">Hors service</option></select>
            </div>
            {selected.length > 0 && <div className="asset-bulk"><b>{selected.length} sélectionné{selected.length > 1 ? "s" : ""}</b><a href={`/api/erp/assets/${selected[0]}/macaron`} target="_blank">Créer le macaron QR</a><button onClick={() => setSelected([])}>Tout effacer</button></div>}
            <div className="asset-table-wrap">
              <table className="asset-table">
                <SortableHead {...parc} lead={<input type="checkbox" aria-label="Tout sélectionner" checked={filtered.length > 0 && selected.length === filtered.length} onChange={(event) => setSelected(event.target.checked ? filtered.map((asset) => asset.id) : [])} />} />
                <tbody>{parc.rows.map((asset) => {
                  const openActions = data.actions.filter((action) => Number(action.assetId) === asset.id && action.status !== "completed").length;
                  const lastInspection = data.inspections.find((inspection) => Number(inspection.assetId) === asset.id);
                  return <tr key={asset.id} onDoubleClick={() => setProfileId(asset.id)}>
                    <td><input type="checkbox" aria-label={`Sélectionner ${asset.name}`} checked={selected.includes(asset.id)} onChange={(event) => setSelected((current) => event.target.checked ? [...current, asset.id] : current.filter((id) => id !== asset.id))} /></td>
                    <td><button className="asset-name" onClick={() => setProfileId(asset.id)}><span className="asset-thumb">{asset.assetType?.toLowerCase().includes("extinct") ? "🧯" : "⚙"}</span><span><b>{asset.name}</b><small>{asset.uniqueCode || `AST-${asset.id}`}</small></span></button></td>
                    <td>{byId(data.assetTypes, asset.assetTypeId)?.name || asset.assetType}</td>
                    <td><b>{byId(data.sites, asset.siteId)?.name || "Site non défini"}</b><small>{asset.location || "Position non renseignée"}</small></td>
                    <td><Status value={asset.status} /></td>
                    <td>{lastInspection ? date(lastInspection.completedAt) : <i>— Non inspecté</i>}</td>
                    <td><Status value={asset.scheduleStatus} /><small>{asset.regulatoryRequired ? date(asset.nextControlAt) : "Non soumis"}{asset.nextInterventionAt ? ` · intervention ${date(asset.nextInterventionAt)}` : ""}</small></td>
                    <td><button className="asset-count" onClick={() => setProfileId(asset.id)}>{openActions}</button></td>
                    <td><div className="asset-links">{asset.qrToken && <a href={`/equipment/${asset.qrToken}`} target="_blank">QR</a>}<a href={`/api/erp/assets/${asset.id}/macaron`} target="_blank">Macaron</a></div></td>
                  </tr>;
                })}</tbody>
              </table>
              <TablePager {...parc} />
              {!filtered.length && <Empty icon="◇" title="Aucun actif trouvé" text="Ajustez vos filtres ou ajoutez le premier actif de ce parc." action="Ajouter un actif" onAction={open} />}
            </div>
          </section>
        </>
      )}
      {view === "actions" && <OperationsList title="Actions ouvertes" rows={data.actions} assets={data.assets} columns={["priority", "status", "dueDate"]} empty="Aucune action ouverte sur le parc." onAsset={setProfileId} />}
      {view === "inspections" && <OperationsList title="Inspections récentes" rows={data.inspections} assets={data.assets} columns={["verdict", "status", "completedAt"]} empty="Aucune inspection sur les 30 derniers jours." onAsset={setProfileId} />}
      {view === "schedule" && <RegulatorySchedule rows={data.schedule} sites={data.sites} onAsset={setProfileId} />}
      {view === "plans" && <OperationsList title="Plans de maintenance préventive" rows={data.plans} assets={data.assets} columns={["triggerType", "nextDueDate", "nextDueValue"]} empty="Aucun plan préventif paramétré." onAsset={setProfileId} />}
      {["hierarchy", "corrective", "spares", "performance", "connectivity"].includes(view) && (
        <GmaoOperations view={view} tenantCompanyId={tenantCompanyId} />
      )}
      {view === "coverage" && <GmaoCoverage />}
      {view === "types" && <AssetSettings data={data} refresh={load} tenantCompanyId={tenantCompanyId} />}
      {profileId && <AssetProfile assetId={profileId} close={() => setProfileId(null)} refreshDashboard={load} tenantCompanyId={tenantCompanyId} />}
      {importOpen && <ImportAssets data={data} store={store} close={() => setImportOpen(false)} done={() => { void load(); }} tenantCompanyId={tenantCompanyId} />}
    </div>
  );
}

function OnboardingStep({ done, number, title, text }: { done: boolean; number: string; title: string; text: string }) {
  return <article className={done ? "done" : ""}><span>{done ? "✓" : number}</span><div><h3>{title}</h3><p>{text}</p></div></article>;
}

function coverageState(score: number) {
  if (score >= 85) return { label: "Opérationnel", tone: "ready" };
  if (score > 0) return { label: "Partiel", tone: "partial" };
  return { label: "À construire", tone: "missing" };
}

function GmaoCoverage() {
  const overall = Math.round(
    gmaoDomains.reduce((sum, domain) => sum + domain.score, 0) /
      gmaoDomains.length,
  );
  const capabilities = gmaoDomains.flatMap((domain) => domain.capabilities);
  const ready = capabilities.filter((item) => item.score >= 85).length;
  const partial = capabilities.filter(
    (item) => item.score > 0 && item.score < 85,
  ).length;
  const missing = capabilities.filter((item) => item.score === 0).length;
  return (
    <div className="gmao-coverage">
      <section className="gmao-audit-hero">
        <div
          className="gmao-score-ring"
          style={{ "--coverage": `${overall * 3.6}deg` } as CSSProperties}
          role="img"
          aria-label={`Taux de couverture GMAO ${overall} pour cent`}
        >
          <div>
            <strong>{overall}%</strong>
            <small>COUVERTURE</small>
          </div>
        </div>
        <div className="gmao-audit-copy">
          <small>AUDIT FONCTIONNEL · VERSION ACTUELLE</small>
          <h2>Une couverture GMAO complète, du terrain au pilotage réseau</h2>
          <p>
            Les six domaines demandés sont maintenant couverts. Les données
            restent isolées par tenant, tandis que la vue réseau EEG consolide
            les indicateurs sans mélanger les opérations.
          </p>
          <div className="gmao-audit-legend">
            <span className="ready"><b>{ready}</b> opérationnelles</span>
            <span className="partial"><b>{partial}</b> partielles</span>
            <span className="missing"><b>{missing}</b> à construire</span>
          </div>
        </div>
        <aside>
          <span>OBJECTIF ATTEINT</span>
          <strong>100%</strong>
          <small>4 lots livrés</small>
        </aside>
      </section>

      <section className="gmao-domain-grid" aria-label="Couverture par domaine">
        {gmaoDomains.map((domain) => (
          <article className="gmao-domain-card" key={domain.id}>
            <header>
              <span className="gmao-domain-icon">{domain.icon}</span>
              <div>
                <small>{domain.number} · DOMAINE</small>
                <h3>{domain.name}</h3>
              </div>
              <strong>{domain.score}%</strong>
            </header>
            <div
              className="gmao-domain-progress"
              role="progressbar"
              aria-label={`Couverture ${domain.name}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={domain.score}
            >
              <i style={{ width: `${domain.score}%` }} />
            </div>
            <div className="gmao-module-tags">
              {domain.modules.map((module) => (
                <span key={module}>{module}</span>
              ))}
            </div>
            <div className="gmao-capability-list">
              {domain.capabilities.map((capability) => {
                const state = coverageState(capability.score);
                return (
                  <div key={capability.name}>
                    <span className={`gmao-state ${state.tone}`}>
                      {state.label}
                    </span>
                    <div>
                      <b>{capability.name}</b>
                      <p>{capability.evidence}</p>
                    </div>
                    <strong>{capability.score}%</strong>
                  </div>
                );
              })}
            </div>
          </article>
        ))}
      </section>

      <section className="gmao-roadmap">
        <header>
          <div>
            <small>PLAN DE COMPLÉTUDE</small>
            <h2>Les quatre lots fonctionnels sont disponibles</h2>
            <p>
              Les écrans, flux et indicateurs sont prêts à être alimentés par
              les utilisateurs maintenance, magasin, achats et production.
            </p>
          </div>
          <span>Statut · couverture complète</span>
        </header>
        <div className="gmao-roadmap-line">
          {gmaoRoadmap.map((phase, index) => (
            <article key={phase.lot}>
              <div className="gmao-roadmap-marker">
                <span>{index + 1}</span>
                {index < gmaoRoadmap.length - 1 && <i />}
              </div>
              <div className="gmao-roadmap-card">
                <header>
                  <div>
                    <small>{phase.lot} · {phase.priority}</small>
                    <h3>{phase.title}</h3>
                    <span>{phase.period}</span>
                  </div>
                  <strong>{phase.target}%</strong>
                </header>
                <ul>
                  {phase.deliverables.map((deliverable) => (
                    <li key={deliverable}>{deliverable}</li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="gmao-method">
        <div>
          <small>MÉTHODE DE CALCUL</small>
          <h3>Score vérifiable, fondé sur les fonctions observées</h3>
        </div>
        <p>
          0% = absent · 1–84% = partiel · 85–100% = opérationnel. Le taux
          global est la moyenne simple des six domaines. Les pourcentages
          mesurent la couverture fonctionnelle du logiciel, pas la qualité des
          données saisies par un tenant.
        </p>
      </section>
    </div>
  );
}
function Kpi({ icon, value, label, tone }: { icon: string; value: number; label: string; tone: string }) {
  return <article className={tone}><span>{icon}</span><div><b>{value}</b><small>{label}</small></div></article>;
}
function Status({ value }: { value: unknown }) {
  return <span className={`asset-status status-${String(value || "unknown")}`}>{display(value)}</span>;
}
function Empty({ icon, title, text, action, onAction }: { icon: string; title: string; text: string; action?: string; onAction?: () => void }) {
  return <div className="asset-empty"><span>{icon}</span><h3>{title}</h3><p>{text}</p>{action && onAction && <button onClick={onAction}>+ {action}</button>}</div>;
}

function OperationsList({ title, rows, assets, columns, empty, onAsset }: { title: string; rows: Row[]; assets: Asset[]; columns: string[]; empty: string; onAsset: (id: number) => void }) {
  const liste = useSortedPage(rows, useMemo(() => [
    { label: "Actif", field: "assetId" },
    { label: "Désignation", field: "title" },
    ...columns.map((column) => ({ label: display(column), field: column })),
  ], [columns]));
  return <section className="asset-list-card asset-operations"><header><div><small>SUIVI OPÉRATIONNEL</small><h2>{title}</h2></div><span>{rows.length} enregistrement{rows.length > 1 ? "s" : ""}</span></header>
    {rows.length ? <div className="asset-table-wrap"><table className="asset-table"><SortableHead {...liste} /><tbody>{liste.rows.map((row) => { const asset = byId(assets, row.assetId); return <tr key={row.id}><td><button className="asset-row-link" onClick={() => asset && onAsset(asset.id)}>{asset?.name || `Actif #${row.assetId}`}</button></td><td>{String(row.title || row.name || row.templateName || "—")}</td>{columns.map((column) => <td key={column}>{column.toLowerCase().includes("date") ? date(row[column]) : display(row[column])}</td>)}</tr>; })}</tbody></table><TablePager {...liste} /></div> : <Empty icon="✓" title={empty} text="Les nouveaux éléments apparaîtront ici automatiquement." />}
  </section>;
}

function RegulatorySchedule({ rows, sites, onAsset }: { rows: Asset[]; sites: Row[]; onAsset: (id: number) => void }) {
  const order: Record<string, number> = { overdue: 0, due_soon: 1, not_scheduled: 2, scheduled: 3, valid: 4 };
  const sorted = [...rows].sort((left, right) => (order[left.scheduleStatus] ?? 9) - (order[right.scheduleStatus] ?? 9) || String(left.nextControlAt).localeCompare(String(right.nextControlAt)));
  // Le tri métier (retards d'abord) reste l'ordre par défaut ; un clic sur une
  // colonne le remplace, un troisième clic le rétablit.
  const echeancier = useSortedPage(sorted, [
    { label: "Équipement", field: "name" },
    { label: "Site", field: "location" },
    { label: "État échéance", field: "scheduleStatus" },
    { label: "Prochain contrôle", field: "nextControlAt" },
    { label: "Intervention", field: "nextInterventionAt" },
    { label: "Périodicité", field: "controlFrequencyMonths" },
    { label: "Automatisation", field: "autoReschedule" },
  ]);
  return <section className="asset-list-card asset-operations regulatory-schedule"><header><div><small>ÉCHÉANCIER RÉGLEMENTAIRE</small><h2>Contrôles automatiquement reprogrammés</h2><p>Chaque contrôle clôturé génère l’intervention suivante, met à jour le plan et notifie les équipes.</p></div><span>{rows.length} équipement{rows.length > 1 ? "s" : ""} suivi{rows.length > 1 ? "s" : ""}</span></header>
    {sorted.length ? <div className="asset-table-wrap"><table className="asset-table"><SortableHead {...echeancier} /><tbody>{echeancier.rows.map((asset) => <tr key={asset.id}><td><button className="asset-row-link" onClick={() => onAsset(asset.id)}><b>{asset.name}</b><small>{asset.uniqueCode}</small></button></td><td>{String(byId(sites, asset.siteId)?.name || asset.location || "Site non défini")}</td><td><Status value={asset.scheduleStatus} />{asset.daysRemaining !== null && <small>{asset.daysRemaining < 0 ? `${Math.abs(asset.daysRemaining)} j de retard` : `${asset.daysRemaining} j restants`}</small>}</td><td><b>{date(asset.nextControlAt)}</b></td><td>{asset.nextInterventionId ? <><Status value={asset.nextInterventionStatus || "planned"} /><small>#{asset.nextInterventionId} · {date(asset.nextInterventionAt)}</small></> : <Status value="not_scheduled" />}</td><td>Tous les {asset.controlFrequencyMonths} mois</td><td><Status value={asset.autoReschedule ? "scheduled" : "not_scheduled"} /><small>Alerte J-{asset.reminderDaysBefore}</small></td></tr>)}</tbody></table><TablePager {...echeancier} /></div> : <Empty icon="↻" title="Aucun équipement réglementé" text="Activez « Soumis à contrôle obligatoire » dans la fiche d’un équipement." />}
  </section>;
}

function AssetSettings({ data, refresh, tenantCompanyId }: { data: DashboardData; refresh: () => Promise<void>; tenantCompanyId: number | null }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submitType(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    const values = Object.fromEntries(new FormData(event.currentTarget).entries());
    try { await jsonPost({ action: "createType", ...values }, tenantCompanyId); event.currentTarget.reset(); await refresh(); } catch (reason) { setError(reason instanceof Error ? reason.message : "Création impossible"); } finally { setBusy(false); }
  }
  async function link(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    const values = Object.fromEntries(new FormData(event.currentTarget).entries());
    try { await jsonPost({ action: "linkTemplate", ...values }, tenantCompanyId); await refresh(); } catch (reason) { setError(reason instanceof Error ? reason.message : "Association impossible"); } finally { setBusy(false); }
  }
  return <div className="asset-settings">
    {error && <div className="asset-alert">{error}</div>}
    <section className="asset-list-card"><header><div><small>RÉFÉRENTIEL</small><h2>Types d’actif</h2><p>Définissez les champs techniques propres à chaque famille.</p></div></header>
      <div className="asset-settings-grid"><form className="asset-form" onSubmit={submitType}><h3>Créer un type</h3><label>Entreprise<select name="companyId" required><option value="">Sélectionner</option>{data.companies.map((company) => <option key={company.id} value={company.id}>{String(company.name)}</option>)}</select></label><div className="asset-form-row"><label>Code<input name="code" required placeholder="EXTINCTEUR" /></label><label>Nom<input name="name" required placeholder="Extincteur" /></label></div><label>Champs personnalisés<textarea name="fields" rows={3} placeholder="Classe de feu, Agent extincteur, Capacité" /></label><label>Description<textarea name="description" rows={3} /></label><button className="asset-primary" disabled={busy}>Créer le type</button></form>
      <div className="asset-type-list">{data.assetTypes.map((type) => <article key={type.id}><span>⚙</span><div><b>{type.name}</b><small>{type.code}</small><p>{JSON.parse(type.fieldsJson || "[]").join(" · ") || "Aucun champ spécifique"}</p></div></article>)}{!data.assetTypes.length && <Empty icon="⚙" title="Aucun type" text="Créez votre première famille d’actifs." />}</div></div>
    </section>
    <section className="asset-list-card"><header><div><small>INSPECTIONS</small><h2>Associer une checklist</h2><p>Chaque actif du type héritera du modèle de contrôle.</p></div></header><form className="asset-inline-form" onSubmit={link}><select name="assetTypeId" required><option value="">Type d’actif</option>{data.assetTypes.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}</select><select name="templateId" required><option value="">Modèle d’inspection</option>{data.templates.map((template) => <option key={template.id} value={template.id}>{String(template.name)}</option>)}</select><button className="asset-primary" disabled={busy}>Associer</button></form>
      <div className="asset-link-list">{data.typeTemplateLinks.map((link) => <span key={link.id}>{byId(data.assetTypes, link.assetTypeId)?.name} → {String(byId(data.templates, link.templateId)?.name || "Modèle")}</span>)}</div>
    </section>
  </div>;
}

type ImportPreview = {
  filename: string;
  format: string;
  sheetName: string;
  headerLine: number;
  headers: string[];
  validRows: number;
  ignoredRows: number;
  sites: string[];
  warnings: string[];
  samples: Array<{ line: number; code: string; name: string; site: string; type: string; frequency: string; status: string; nextMaintenance: string }>;
};
type ImportResult = {
  created: number;
  updated: number;
  skipped: number;
  plansCreated: number;
  sitesCreated: number;
  errors: Array<{ line: number; message: string }>;
};

function ImportAssets({ data, store, close, done, tenantCompanyId }: { data: DashboardData; store: Store; close: () => void; done: () => void; tenantCompanyId: number | null }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [companyId, setCompanyId] = useState(
    tenantCompanyId ? String(tenantCompanyId) : "",
  );
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    const form = new FormData(event.currentTarget);
    form.set("mode", preview ? "commit" : "preview");
    if (tenantCompanyId)
      form.set("tenantScopeId", String(tenantCompanyId));
    const response = await fetch("/api/erp/assets/import", { method: "POST", body: form });
    const body = await response.json() as { error?: string; preview?: ImportPreview } & Partial<ImportResult>;
    setBusy(false);
    if (!response.ok) return setError(body.error || body.errors?.[0]?.message || "Import impossible");
    if (body.preview) {
      setPreview(body.preview);
      setResult(null);
      return;
    }
    setResult({
      created: body.created || 0,
      updated: body.updated || 0,
      skipped: body.skipped || 0,
      plansCreated: body.plansCreated || 0,
      sitesCreated: body.sitesCreated || 0,
      errors: body.errors || [],
    });
    setPreview(null);
    done();
  }
  return <div className="asset-modal-bg" onMouseDown={(event) => event.target === event.currentTarget && close()}><section className="asset-dialog asset-import-dialog"><header><div><small>IMPORT INTELLIGENT</small><h2>Importer des équipements</h2></div><button onClick={close} aria-label="Fermer">×</button></header><form className="asset-form" onSubmit={submit}>
    <div className="asset-import-note"><b>CSV et Excel .xlsx acceptés</b><span>Le système détecte la ligne d’en-tête, les sites, codes, séries, capacités, fournisseurs, statuts, périodicités et échéances.</span><small>Prévisualisation obligatoire avant création · 1 000 équipements et 10 Mo maximum.</small></div>
    {error && <div className="asset-alert">{error}</div>}
    {result && <section className="asset-import-result"><b>Import terminé</b><div><span><strong>{result.created}</strong> créés</span><span><strong>{result.updated}</strong> mis à jour</span><span><strong>{result.plansCreated}</strong> plans créés</span><span><strong>{result.sitesCreated}</strong> sites créés</span></div>{result.errors.length > 0 && <details><summary>{result.errors.length} ligne(s) à corriger</summary>{result.errors.slice(0, 20).map((item) => <p key={`${item.line}-${item.message}`}>Ligne {item.line} · {item.message}</p>)}</details>}<button type="button" className="asset-primary" onClick={close}>Fermer</button></section>}
    {!result && <>
      <label>Entreprise<select name="companyId" required value={companyId} onChange={(event) => { setCompanyId(event.target.value); setPreview(null); }}><option value="">Sélectionner</option>{data.companies.map((company) => <option key={company.id} value={company.id}>{String(company.name)}</option>)}</select></label>
      <label>Client<select name="clientId" required onChange={() => setPreview(null)}><option value="">Sélectionner</option>{store.clients.filter((client) => String(client.companyId) === companyId).map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}</select></label>
      <div className="asset-form-row"><label>Site par défaut<select name="siteId" onChange={() => setPreview(null)}><option value="">Détecter depuis le fichier</option>{data.sites.filter((site) => String(site.companyId) === companyId).map((site) => <option key={site.id} value={site.id}>{String(site.name)}</option>)}</select></label><label>Type par défaut<select name="assetTypeId" onChange={() => setPreview(null)}><option value="">Détecter automatiquement</option>{data.assetTypes.filter((type) => String(type.companyId) === companyId).map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}</select></label></div>
      <div className="asset-form-row"><label>Sites détectés<select name="createSites" defaultValue="true" onChange={() => setPreview(null)}><option value="true">Créer les sites manquants</option><option value="false">Utiliser seulement le site par défaut</option></select></label><label>Codes déjà existants<select name="duplicateMode" defaultValue="update" onChange={() => setPreview(null)}><option value="update">Mettre à jour l’équipement</option><option value="skip">Ignorer la ligne</option></select></label></div>
      <label className="asset-dropzone"><input type="file" name="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" required onChange={() => { setPreview(null); setResult(null); }} /><span>⇧</span><b>Glissez votre fichier CSV ou Excel ici</b><small>ou cliquez pour le parcourir</small></label>
      {preview && <section className="asset-import-preview"><header><div><small>PRÉVISUALISATION VALIDÉE</small><h3>{preview.filename}</h3><p>{preview.validRows} équipement(s) · {preview.sites.length} site(s) détecté(s) · en-tête ligne {preview.headerLine}</p></div><button type="button" onClick={() => setPreview(null)}>Modifier</button></header>{preview.warnings.map((warning) => <p className="asset-import-warning" key={warning}>△ {warning}</p>)}<div className="asset-import-sites"><b>Sites détectés</b>{preview.sites.map((site) => <span key={site}>{site}</span>)}</div><div className="asset-table-wrap"><table className="asset-table"><thead><tr><th>Code</th><th>Équipement</th><th>Site</th><th>Plan</th><th>Statut</th></tr></thead><tbody>{preview.samples.map((sample) => <tr key={`${sample.line}-${sample.code}`}><td>{sample.code}</td><td>{sample.name}</td><td>{sample.site}</td><td>{sample.frequency}<small>{sample.nextMaintenance ? `Échéance ${date(sample.nextMaintenance)}` : "À programmer"}</small></td><td><Status value={sample.status} /></td></tr>)}</tbody></table></div></section>}
      <button className="asset-primary" disabled={busy}>{busy ? "Analyse en cours…" : preview ? `Confirmer l’import de ${preview.validRows} équipement(s)` : "Analyser et prévisualiser"}</button>
    </>}
  </form></section></div>;
}

type AssetDetail = {
  serverNow: string;
  asset: Asset & Record<string, unknown>;
  assetType: AssetType | null;
  client: Row | null;
  site: Row | null;
  actions: Row[];
  observations: Row[];
  plans: Row[];
  usage: Row[];
  inspections: Row[];
  upcomingInterventions: Row[];
  attachments: Row[];
  auditEvents: Row[];
};

const profileTabs = ["overview", "activity", "details", "documents", "images", "maintenance", "usage", "observations"] as const;
const profileLabels: Record<string, string> = { overview: "Vue d’ensemble", activity: "Activité", details: "Détails", documents: "Documents", images: "Images", maintenance: "Maintenance", usage: "Utilisation", observations: "Observations" };

function AssetProfile({ assetId, close, refreshDashboard, tenantCompanyId }: { assetId: number; close: () => void; refreshDashboard: () => Promise<void>; tenantCompanyId: number | null }) {
  const [detail, setDetail] = useState<AssetDetail | null>(null);
  const [tab, setTab] = useState<(typeof profileTabs)[number]>("overview");
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const params = new URLSearchParams({ assetId: String(assetId) });
    if (tenantCompanyId)
      params.set("tenantId", String(tenantCompanyId));
    const response = await fetch(`/api/erp/assets?${params}`, { cache: "no-store" });
    const body = await response.json() as AssetDetail & { error?: string };
    if (!response.ok) return setError(body.error || "Chargement impossible");
    setDetail(body); setError("");
  }, [assetId, tenantCompanyId]);
  useEffect(() => {
    const initial = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(initial);
  }, [load]);
  async function mutate(payload: Record<string, unknown>) {
    try { await jsonPost({ ...payload, assetId }, tenantCompanyId); await load(); await refreshDashboard(); return true; } catch (reason) { setError(reason instanceof Error ? reason.message : "Opération impossible"); return false; }
  }
  if (!detail) return <div className="asset-modal-bg"><section className="asset-profile asset-profile-loading">{error || "Chargement de la fiche actif…"}</section></div>;
  const { asset } = detail;
  return <div className="asset-modal-bg asset-profile-bg"><section className="asset-profile" role="dialog" aria-modal="true" aria-label={`Fiche ${asset.name}`}>
    <header className="asset-profile-head"><button className="asset-back" onClick={close}>← <span>Actifs</span></button><div className="asset-profile-identity"><span className="asset-profile-photo">{asset.assetType?.toLowerCase().includes("extinct") ? "🧯" : "⚙"}</span><div><small>{asset.uniqueCode || `AST-${asset.id}`}</small><h2>{asset.name}</h2><p>{detail.assetType?.name || asset.assetType} · {String(detail.site?.name || "Site non défini")}</p></div></div><div className="asset-profile-actions"><Status value={asset.status} />{asset.qrToken && <a href={`/equipment/${asset.qrToken}`} target="_blank">Ouvrir le QR</a>}<button onClick={close} aria-label="Fermer">×</button></div></header>
    <nav className="asset-profile-tabs" aria-label="Sections de l’actif">{profileTabs.map((item) => <button key={item} className={tab === item ? "active" : ""} onClick={() => setTab(item)}>{profileLabels[item]}{item === "maintenance" && <small>NOUVEAU</small>}</button>)}</nav>
    {error && <div className="asset-alert">{error}</div>}
    <div className="asset-profile-body">
      {tab === "overview" && <Overview detail={detail} change={setTab} mutate={mutate} />}
      {tab === "activity" && <Activity detail={detail} mutate={mutate} />}
      {tab === "details" && <Details detail={detail} mutate={mutate} />}
      {tab === "documents" && <Files detail={detail} purpose="document" load={load} />}
      {tab === "images" && <Files detail={detail} purpose="image" load={load} />}
      {tab === "maintenance" && <MaintenancePlans detail={detail} mutate={mutate} />}
      {tab === "usage" && <Usage detail={detail} mutate={mutate} />}
      {tab === "observations" && <Observations detail={detail} mutate={mutate} load={load} />}
    </div>
  </section></div>;
}

function Overview({ detail, change, mutate }: { detail: AssetDetail; change: (tab: (typeof profileTabs)[number]) => void; mutate: (payload: Record<string, unknown>) => Promise<boolean> }) {
  const openActions = detail.actions.filter((action) => action.status !== "completed");
  const openObservations = detail.observations.filter((observation) => observation.status !== "resolved");
  const images = detail.attachments.filter((file) => file.purpose === "image");
  const documents = detail.attachments.filter((file) => file.purpose !== "image");
  const nextIntervention = detail.upcomingInterventions[0];
  const dueTime = detail.asset.nextControlAt ? new Date(String(detail.asset.nextControlAt)).getTime() : NaN;
  const serverNow = new Date(detail.serverNow).getTime();
  const daysRemaining = Number.isFinite(dueTime) && Number.isFinite(serverNow) ? Math.ceil((dueTime - serverNow) / 86_400_000) : null;
  const scheduleStatus = !detail.asset.regulatoryRequired ? "not_required" : !detail.asset.nextControlAt ? "not_scheduled" : daysRemaining !== null && daysRemaining < 0 ? "overdue" : daysRemaining !== null && daysRemaining <= Number(detail.asset.reminderDaysBefore || 30) ? "due_soon" : nextIntervention ? "scheduled" : "valid";
  return <div className="asset-overview-grid">
    <section className="asset-card asset-position"><CardTitle title="Position" /><div>{detail.asset.latitude && detail.asset.longitude ? <><span className="map-pin">⌖</span><h3>{detail.asset.latitude}, {detail.asset.longitude}</h3><a href={`https://www.google.com/maps?q=${detail.asset.latitude},${detail.asset.longitude}`} target="_blank">Ouvrir la carte</a></> : <Empty icon="⌖" title="Position non disponible" text="Elle peut être renseignée lors d’une inspection ou depuis la fiche Détails." />}</div></section>
    <section className="asset-card"><CardTitle title="Conformité & prochaine échéance" /><div className="asset-health"><div className="asset-health-statuses"><Status value={detail.asset.status} /><Status value={detail.asset.complianceStatus} /><Status value={scheduleStatus} /></div><p>Prochain contrôle : <b>{date(detail.asset.nextControlAt || detail.asset.nextMaintenance)}</b>{daysRemaining !== null && <small>{daysRemaining < 0 ? ` · ${Math.abs(daysRemaining)} jour(s) de retard` : ` · dans ${daysRemaining} jour(s)`}</small>}</p>{nextIntervention ? <p>Intervention automatique : <b>#{nextIntervention.id} · {date(nextIntervention.scheduledAt)}</b></p> : detail.asset.regulatoryRequired && <p><b>Intervention à générer</b></p>}<p>Reprogrammation : <b>{detail.asset.autoReschedule ? "Automatique" : "Désactivée"}</b> · alerte J-{String(detail.asset.reminderDaysBefore || 30)}</p><a href={`/api/erp/assets/${detail.asset.id}/macaron`} target="_blank">Télécharger le macaron QR</a></div></section>
    <section className="asset-card"><CardTitle title="Activité" action="Voir tout" onAction={() => change("activity")} /><div className="asset-mini-tabs"><b>À faire · {openActions.length}</b><span>Terminé · {detail.actions.length - openActions.length}</span></div>{openActions.length ? openActions.slice(0, 3).map((action) => <article className="asset-mini-row" key={action.id}><span>!</span><div><b>{String(action.title)}</b><small>{date(action.dueDate)}</small></div><button onClick={() => void mutate({ action: "completeAction", actionId: action.id })}>Terminer</button></article>) : <Empty icon="✓" title="Aucune action en attente" text="Les inspections et plans préventifs alimentent cette liste." />}</section>
    <section className="asset-card"><CardTitle title="Images" action="Voir tout" onAction={() => change("images")} />{images.length ? <div className="asset-image-preview">{images.slice(0, 4).map((file) => <img key={file.id} src={String(file.url)} alt={String(file.filename)} />)}</div> : <Empty icon="▧" title="Aucune image" text="Documentez l’état de l’actif au fil du temps." action="Ajouter" onAction={() => change("images")} />}</section>
    <section className="asset-card"><CardTitle title="Documents" action="Voir tout" onAction={() => change("documents")} />{documents.length ? documents.slice(0, 4).map((file) => <a className="asset-file-row" key={file.id} href={String(file.url)} target="_blank"><span>▤</span><b>{String(file.filename)}</b><small>{Math.round(Number(file.size) / 1024)} Ko</small></a>) : <Empty icon="▤" title="Aucun document" text="Ajoutez notices, contrats et certificats de conformité." action="Ajouter" onAction={() => change("documents")} />}</section>
    <section className="asset-card"><CardTitle title="Observations" action="Voir tout" onAction={() => change("observations")} />{openObservations.length ? openObservations.slice(0, 4).map((observation) => <article className="asset-mini-row" key={observation.id}><span>△</span><div><b>{String(observation.title)}</b><small>{display(observation.category)} · {date(observation.createdAt)}</small></div></article>) : <Empty icon="△" title="Aucune observation ouverte" text="Les anomalies actives liées à cet actif apparaîtront ici." action="Signaler" onAction={() => change("observations")} />}</section>
  </div>;
}
function CardTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) { return <header className="asset-card-title"><h3>{title}</h3>{action && <button onClick={onAction}>{action}</button>}</header>; }

function Activity({ detail, mutate }: { detail: AssetDetail; mutate: (payload: Record<string, unknown>) => Promise<boolean> }) {
  const todo = detail.actions.filter((action) => action.status !== "completed");
  const done = detail.actions.filter((action) => action.status === "completed");
  const [adding, setAdding] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); if (await mutate({ action: "createAction", ...Object.fromEntries(new FormData(event.currentTarget).entries()) })) { event.currentTarget.reset(); setAdding(false); } }
  return <div className="asset-section"><div className="asset-section-head"><div><small>TRAVAIL À RÉALISER</small><h2>Activité</h2></div><button className="asset-primary" onClick={() => setAdding(!adding)}>+ Ajouter une action</button></div>{adding && <form className="asset-inline-editor" onSubmit={submit}><input name="title" required placeholder="Action à réaliser" /><select name="priority"><option value="normal">Priorité normale</option><option value="high">Haute</option><option value="critical">Critique</option></select><input name="dueDate" type="date" /><input name="assignedTo" placeholder="Responsable" /><button>Enregistrer</button></form>}<div className="asset-columns"><TaskColumn title="À faire" rows={todo} empty="Aucune action à traiter" complete={(id) => void mutate({ action: "completeAction", actionId: id })} /><TaskColumn title="Terminé" rows={done} empty="Aucune action terminée" /></div></div>;
}
function TaskColumn({ title, rows, empty, complete }: { title: string; rows: Row[]; empty: string; complete?: (id: number) => void }) { return <section className="asset-task-column"><h3>{title}<span>{rows.length}</span></h3>{rows.map((row) => <article key={row.id}><div><Status value={row.priority} /><h4>{String(row.title)}</h4><p>{String(row.description || "Aucun détail")}</p><small>{row.assignedTo ? `Responsable : ${row.assignedTo}` : "Non affectée"} · {date(row.dueDate || row.completedAt)}</small></div>{complete && <button onClick={() => complete(row.id)}>✓ Terminer</button>}</article>)}{!rows.length && <Empty icon="✓" title={empty} text="Cette colonne se met à jour automatiquement." />}</section>; }

function Details({ detail, mutate }: { detail: AssetDetail; mutate: (payload: Record<string, unknown>) => Promise<boolean> }) {
  const asset = detail.asset;
  const customFields = (() => { try { return JSON.parse(detail.assetType?.fieldsJson || "[]") as string[]; } catch { return []; } })();
  const attributes = (() => { try { return JSON.parse(String(asset.attributesJson || "{}")) as Record<string, string>; } catch { return {}; } })();
  async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const form = new FormData(event.currentTarget); const attr = Object.fromEntries(customFields.map((field) => [field, form.get(`attr-${field}`) || ""])); await mutate({ action: "updateAsset", ...Object.fromEntries(form.entries()), attributes: attr }); }
  return <form className="asset-detail-form" onSubmit={submit}><div className="asset-section-head"><div><small>CARACTÉRISTIQUES</small><h2>Détails de l’actif</h2></div><button className="asset-primary">Enregistrer les modifications</button></div><div className="asset-detail-grid"><section className="asset-card"><CardTitle title="Résumé" /><label>ID unique<input name="uniqueCode" defaultValue={asset.uniqueCode} required /></label><label>Nom affiché<input name="name" defaultValue={asset.name} required /></label><label>Statut<select name="status" defaultValue={asset.status}><option value="operational">Opérationnel</option><option value="maintenance">En maintenance</option><option value="attention">À surveiller</option><option value="out_of_service">Hors service</option><option value="archived">Archivé</option></select></label><label>Localisation<input name="location" defaultValue={asset.location} /></label><label>Description<textarea name="description" rows={4} defaultValue={String(asset.description || "")} /></label></section><section className="asset-card"><CardTitle title="Technique" /><label>Fabricant<input name="manufacturer" defaultValue={asset.manufacturer} /></label><label>Modèle<input name="model" defaultValue={asset.model} /></label><label>Numéro de série<input name="serialNumber" defaultValue={asset.serialNumber} /></label><label>Fournisseur<input name="supplierName" defaultValue={String(asset.supplierName || "")} /></label><div className="asset-form-row"><label>Latitude<input name="latitude" defaultValue={String(asset.latitude || "")} /></label><label>Longitude<input name="longitude" defaultValue={String(asset.longitude || "")} /></label></div></section><section className="asset-card"><CardTitle title="Acquisition" /><label>Date d’acquisition<input type="date" name="acquisitionDate" defaultValue={String(asset.acquisitionDate || "").slice(0, 10)} /></label><label>Mise en service<input type="date" name="commissioningDate" defaultValue={String(asset.commissioningDate || "").slice(0, 10)} /></label><label>Fin de garantie<input type="date" name="warrantyExpiresAt" defaultValue={String(asset.warrantyExpiresAt || "").slice(0, 10)} /></label><label>Prix d’achat (FCFA)<input type="number" name="purchasePriceXof" defaultValue={Number(asset.purchasePriceXof || 0)} /></label></section><section className="asset-card regulatory-settings"><CardTitle title="Contrôle réglementaire" /><label>Équipement soumis à contrôle<select name="regulatoryRequired" defaultValue={String(Boolean(asset.regulatoryRequired))}><option value="true">Oui · obligatoire</option><option value="false">Non</option></select></label><label>Reprogrammation après contrôle<select name="autoReschedule" defaultValue={String(Boolean(asset.autoReschedule))}><option value="true">Automatique</option><option value="false">Désactivée</option></select></label><div className="asset-form-row"><label>Périodicité (mois)<input type="number" min="1" max="60" name="controlFrequencyMonths" defaultValue={Number(asset.controlFrequencyMonths || 12)} /></label><label>Alerte avant échéance (jours)<input type="number" min="1" max="180" name="reminderDaysBefore" defaultValue={Number(asset.reminderDaysBefore || 30)} /></label></div><label>Prochaine échéance<input type="date" name="nextControlAt" defaultValue={String(asset.nextControlAt || "").slice(0, 10)} /></label><p>À la clôture d’une checklist, la date, le plan, l’action, l’intervention suivante et les notifications sont synchronisés automatiquement.</p></section><section className="asset-card"><CardTitle title={detail.assetType?.name || "Données spécifiques"} />{customFields.map((field) => <label key={field}>{field}<input name={`attr-${field}`} defaultValue={attributes[field] || ""} placeholder="— Non défini" /></label>)}{!customFields.length && <Empty icon="⚙" title="Aucun champ spécifique" text="Ajoutez des champs depuis Paramètres > Types d’actif." />}</section></div></form>;
}

function Files({ detail, purpose, load }: { detail: AssetDetail; purpose: "document" | "image"; load: () => Promise<void> }) {
  const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  const files = detail.attachments.filter((file) => purpose === "image" ? file.purpose === "image" : file.purpose !== "image");
  async function upload(file: File) { setBusy(true); setError(""); const form = new FormData(); form.set("entityType", "asset"); form.set("entityId", String(detail.asset.id)); form.set("purpose", purpose); form.set("file", file); try { const response = await fetch("/api/erp/files", { method: "POST", body: form }); const body = await response.json() as { error?: string }; if (!response.ok) throw new Error(body.error || "Dépôt impossible"); await load(); } catch (reason) { setError(navigator.onLine ? (reason instanceof Error ? reason.message : "Dépôt impossible") : "Le dépôt de fichiers nécessite une connexion. Vos autres saisies restent disponibles hors ligne."); } finally { setBusy(false); } }
  return <div className="asset-section"><div className="asset-section-head"><div><small>COFFRE-FORT NUMÉRIQUE</small><h2>{purpose === "image" ? "Galerie d’images" : "Documents de l’actif"}</h2></div></div>{error && <div className="asset-alert">{error}</div>}<label className="asset-dropzone" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); const file = event.dataTransfer.files[0]; if (file) void upload(file); }}><input type="file" accept={purpose === "image" ? "image/*" : ".pdf,.docx,.xlsx,.csv,image/*"} onChange={(event) => { const file = event.target.files?.[0]; if (file) void upload(file); }} /><span>{purpose === "image" ? "▧" : "⇧"}</span><b>{busy ? "Téléversement…" : "Glissez vos fichiers ici"}</b><small>ou cliquez pour parcourir · 15 Mo maximum</small></label>{files.length ? <div className={purpose === "image" ? "asset-gallery" : "asset-file-grid"}>{files.map((file) => purpose === "image" ? <a href={String(file.url)} target="_blank" key={file.id}><img src={String(file.url)} alt={String(file.filename)} /><b>{String(file.filename)}</b><small>{date(file.createdAt)}</small></a> : <a href={String(file.url)} target="_blank" key={file.id}><span>▤</span><div><b>{String(file.filename)}</b><small>{Math.round(Number(file.size) / 1024)} Ko · {date(file.createdAt)}</small></div></a>)}</div> : <Empty icon={purpose === "image" ? "▧" : "▤"} title={purpose === "image" ? "Aucune image" : "Aucun document"} text="Les fichiers ajoutés apparaîtront ici avec leur historique." />}</div>;
}

function MaintenancePlans({ detail, mutate }: { detail: AssetDetail; mutate: (payload: Record<string, unknown>) => Promise<boolean> }) {
  const [adding, setAdding] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); if (await mutate({ action: "createMaintenancePlan", ...Object.fromEntries(new FormData(event.currentTarget).entries()) })) { event.currentTarget.reset(); setAdding(false); } }
  return <div className="asset-section"><div className="asset-section-head"><div><small>PRÉVENTIF AUTOMATISÉ</small><h2>Plans de maintenance</h2><p>Déclenchement par date, heures de fonctionnement, odomètre ou besoin constaté.</p></div><button className="asset-primary" onClick={() => setAdding(!adding)}>+ Nouveau plan</button></div>{adding && <form className="asset-inline-editor" onSubmit={submit}><input name="name" required placeholder="Ex. Révision annuelle" /><select name="triggerType"><option value="time">Intervalle de temps</option><option value="runtime">Heures de fonctionnement</option><option value="odometer">Odomètre</option><option value="condition">Au besoin / selon état</option></select><input name="intervalValue" type="number" min="0" defaultValue="12" /><select name="intervalUnit"><option value="months">Mois</option><option value="days">Jours</option><option value="weeks">Semaines</option><option value="years">Années</option><option value="heures">Heures</option><option value="au besoin">Au besoin</option></select><input name="nextDueDate" type="date" /><button>Créer le plan</button></form>}<div className="asset-plan-grid">{detail.plans.map((plan) => <article key={plan.id}><span>↻</span><div><h3>{String(plan.name)}</h3><Status value={plan.active ? "operational" : "archived"} /><p>Déclencheur : <b>{display(plan.triggerType)}</b></p><p>Intervalle : <b>{Number(plan.intervalValue) > 0 ? `${String(plan.intervalValue)} ${String(plan.intervalUnit)}` : "Selon besoin constaté"}</b></p><p>Prochaine échéance : <b>{plan.nextDueDate ? date(plan.nextDueDate) : plan.triggerType === "time" ? "À programmer" : plan.nextDueValue ? `${plan.nextDueValue} ${plan.intervalUnit}` : "Selon état / relevé"}</b></p></div></article>)}{!detail.plans.length && <Empty icon="↻" title="Aucun plan préventif" text="Créez un plan pour anticiper les opérations et réduire les arrêts." action="Créer un plan" onAction={() => setAdding(true)} />}</div></div>;
}

function Usage({ detail, mutate }: { detail: AssetDetail; mutate: (payload: Record<string, unknown>) => Promise<boolean> }) {
  async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); if (await mutate({ action: "recordUsage", ...Object.fromEntries(new FormData(event.currentTarget).entries()) })) event.currentTarget.reset(); }
  const max = Math.max(...detail.usage.map((row) => Number(row.value)), 1);
  return <div className="asset-section"><div className="asset-section-head"><div><small>TÉLÉMATIQUE & RELEVÉS</small><h2>Utilisation</h2><p>Les seuils atteints génèrent automatiquement une action préventive.</p></div></div><form className="asset-inline-editor" onSubmit={submit}><select name="readingType"><option value="runtime">Heures de fonctionnement</option><option value="odometer">Odomètre</option><option value="cycles">Cycles</option></select><input name="value" type="number" min="0" required placeholder="Valeur" /><input name="unit" placeholder="Unité (heures, km…)" /><input name="capturedAt" type="datetime-local" /><input name="note" placeholder="Note" /><button>Enregistrer le relevé</button></form>{detail.usage.length ? <div className="asset-usage-layout"><section className="asset-card"><CardTitle title="Tendance" /><div className="asset-bars">{[...detail.usage].reverse().slice(-12).map((row) => <div key={row.id}><span style={{ height: `${Math.max(8, Number(row.value) / max * 100)}%` }}></span><small>{date(row.capturedAt)}</small></div>)}</div></section><section className="asset-card"><CardTitle title="Derniers relevés" />{detail.usage.slice(0, 10).map((row) => <article className="asset-file-row" key={row.id}><span>↗</span><b>{row.value} {String(row.unit)}</b><small>{display(row.readingType)} · {date(row.capturedAt)}</small></article>)}</section></div> : <Empty icon="↗" title="Aucun relevé d’utilisation" text="Ajoutez un premier relevé manuel ou connectez un capteur." />}</div>;
}

function Observations({ detail, mutate, load }: { detail: AssetDetail; mutate: (payload: Record<string, unknown>) => Promise<boolean>; load: () => Promise<void> }) {
  const [adding, setAdding] = useState(false); const [filter, setFilter] = useState<"open" | "resolved">("open"); const [message, setMessage] = useState("");
  const rows = detail.observations.filter((observation) => filter === "resolved" ? observation.status === "resolved" : observation.status !== "resolved");
  async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const values = Object.fromEntries(new FormData(event.currentTarget).entries()); const offlineId = crypto.randomUUID(); if (!navigator.onLine) { const count = queueOperation({ action: "createObservation", assetId: detail.asset.id, offlineId, ...values }, "/api/erp/assets"); setMessage(`Observation enregistrée hors ligne · ${count} opération(s) à synchroniser.`); event.currentTarget.reset(); setAdding(false); return; } if (await mutate({ action: "createObservation", offlineId, ...values })) { event.currentTarget.reset(); setAdding(false); await load(); } }
  return <div className="asset-section"><div className="asset-section-head"><div><small>ANOMALIES & AMÉLIORATION</small><h2>Observations</h2><p>Signalement rapide, traçable et disponible hors ligne.</p></div><button className="asset-primary" onClick={() => setAdding(!adding)}>+ Signaler une observation</button></div>{message && <div className="asset-offline-note">◉ {message}</div>}{adding && <form className="asset-observation-form" onSubmit={submit}><label>Catégorie<select name="category"><option value="danger">Danger</option><option value="near_miss">Évité de justesse</option><option value="incident">Incident</option><option value="material_damage">Dégâts matériels</option><option value="quality">Problème de qualité</option><option value="maintenance">Maintenance</option><option value="celebration">Célébration</option></select></label><label>Sévérité<select name="severity"><option value="low">Faible</option><option value="medium">Moyenne</option><option value="high">Haute</option><option value="critical">Critique</option></select></label><label className="wide">Titre<input name="title" required placeholder="Décrivez brièvement le constat" /></label><label className="wide">Description<textarea name="description" rows={4} placeholder="Contexte, risque et action immédiate…" /></label><button className="asset-primary">Enregistrer l’observation</button></form>}<div className="asset-mini-tabs asset-observation-tabs"><button className={filter === "open" ? "active" : ""} onClick={() => setFilter("open")}>En cours</button><button className={filter === "resolved" ? "active" : ""} onClick={() => setFilter("resolved")}>Résolues</button></div>{rows.length ? <div className="asset-observation-list">{rows.map((observation) => <article key={observation.id}><span className={`observation-icon severity-${observation.severity}`}>△</span><div><div><Status value={observation.category} /><Status value={observation.severity} /></div><h3>{String(observation.title)}</h3><p>{String(observation.description || "Aucun détail")}</p><small>Signalée par {String(observation.reportedBy)} · {date(observation.createdAt)}</small>{observation.resolution && <blockquote>{String(observation.resolution)}</blockquote>}</div>{observation.status !== "resolved" && <button onClick={() => { const resolution = window.prompt("Résolution apportée"); if (resolution) void mutate({ action: "resolveObservation", observationId: observation.id, resolution }); }}>Marquer résolue</button>}</article>)}</div> : <Empty icon="△" title={filter === "open" ? "Aucune observation en cours" : "Aucune observation résolue"} text="Les signalements associés à cet actif apparaîtront ici." action={filter === "open" ? "Signaler une observation" : undefined} onAction={() => setAdding(true)} />}</div>;
}
