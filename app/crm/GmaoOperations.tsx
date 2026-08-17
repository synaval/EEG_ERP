"use client";

import {
  FormEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { SortableHead, TablePager, useSortedPage } from "./ux";

type Row = Record<string, string | number | boolean | null> & { id: number };
type GmaoData = {
  assets: Row[];
  inventory: Row[];
  suppliers: Row[];
  purchaseOrders: Row[];
  workOrders: Row[];
  spareParts: Row[];
  workOrderParts: Row[];
  movements: Row[];
  productionReadings: Row[];
  devices: Row[];
  readings: Row[];
  ticketAttachments: Row[];
  kpis: {
    mtbfMinutes: number;
    mttrMinutes: number;
    availability: number;
    plannedMaintenanceRate: number;
    maintenanceCostXof: number;
    oee: number;
    oeeAvailability: number;
    oeePerformance: number;
    oeeQuality: number;
    failureCount: number;
    completedWorkOrders: number;
  };
};

const emptyData: GmaoData = {
  assets: [],
  inventory: [],
  suppliers: [],
  purchaseOrders: [],
  workOrders: [],
  spareParts: [],
  workOrderParts: [],
  movements: [],
  productionReadings: [],
  devices: [],
  readings: [],
  ticketAttachments: [],
  kpis: {
    mtbfMinutes: 0,
    mttrMinutes: 0,
    availability: 0,
    plannedMaintenanceRate: 0,
    maintenanceCostXof: 0,
    oee: 0,
    oeeAvailability: 0,
    oeePerformance: 0,
    oeeQuality: 0,
    failureCount: 0,
    completedWorkOrders: 0,
  },
};

const label: Record<string, string> = {
  reported: "Déclarée",
  acknowledged: "Prise en compte",
  planned: "Planifiée",
  in_progress: "En cours",
  waiting_parts: "Attente pièces",
  completed: "Terminée",
  cancelled: "Annulée",
  corrective: "Corrective",
  preventive: "Préventive",
  condition: "Conditionnelle",
  critical: "Critique",
  high: "Haute",
  medium: "Moyenne",
  normal: "Normale",
  low: "Faible",
  ordered: "Commandée",
  partially_received: "Réception partielle",
  received: "Réceptionnée",
  in: "Entrée",
  out: "Sortie",
  reserve: "Réservation",
  release: "Libération",
  active: "Connecté",
};
const display = (value: unknown) => label[String(value)] || String(value || "—");
const byId = (rows: Row[], id: unknown) =>
  rows.find((row) => row.id === Number(id));
const money = (value: unknown) =>
  `${new Intl.NumberFormat("fr-FR").format(Number(value) || 0)} FCFA`;
const date = (value: unknown) =>
  value ? new Date(String(value)).toLocaleString("fr-FR") : "—";
const duration = (minutes: unknown) => {
  const value = Number(minutes) || 0;
  if (!value) return "Données insuffisantes";
  if (value < 60) return `${value} min`;
  const hours = Math.floor(value / 60);
  const remainder = value % 60;
  return `${hours} h${remainder ? ` ${remainder} min` : ""}`;
};

export default function GmaoOperations({
  view,
  tenantCompanyId,
}: {
  view: string;
  tenantCompanyId: number | null;
}) {
  const [data, setData] = useState<GmaoData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [deviceSecret, setDeviceSecret] = useState<{
    code: string;
    token: string;
  } | null>(null);
  const load = useCallback(async () => {
    try {
      const query = tenantCompanyId ? `?tenantId=${tenantCompanyId}` : "";
      const response = await fetch(`/api/erp/gmao${query}`, {
        cache: "no-store",
      });
      const body = (await response.json()) as GmaoData & { error?: string };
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
      setError("Sélectionnez un tenant pour enregistrer une opération GMAO.");
      return null;
    }
    setError("");
    setNotice("");
    const response = await fetch("/api/erp/gmao", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...payload,
        tenantScopeId: tenantCompanyId,
      }),
    });
    const body = (await response.json()) as Record<string, unknown> & {
      error?: string;
    };
    if (!response.ok) {
      setError(body.error || "L’opération a échoué");
      return null;
    }
    if (body.token && body.device) {
      const device = body.device as Record<string, unknown>;
      setDeviceSecret({
        code: String(device.code || ""),
        token: String(body.token),
      });
    }
    setNotice("Enregistrement effectué.");
    await load();
    return body;
  }

  if (loading)
    return <div className="asset-loading">Chargement de la GMAO…</div>;
  return (
    <div className="gmao-ops">
      {!tenantCompanyId && (
        <div className="gmao-scope-note">
          <b>Vue réseau en lecture seule</b>
          <span>
            Sélectionnez un tenant pour créer ou modifier des données GMAO.
          </span>
        </div>
      )}
      {error && <div className="asset-alert" role="alert">{error}</div>}
      {notice && <div className="asset-offline-note">{notice}</div>}
      {view === "hierarchy" && (
        <Hierarchy data={data} post={post} disabled={!tenantCompanyId} />
      )}
      {view === "corrective" && (
        <Corrective data={data} post={post} disabled={!tenantCompanyId} />
      )}
      {view === "spares" && (
        <Spares data={data} post={post} disabled={!tenantCompanyId} />
      )}
      {view === "performance" && (
        <Performance data={data} post={post} disabled={!tenantCompanyId} />
      )}
      {view === "connectivity" && (
        <Connectivity
          data={data}
          post={post}
          disabled={!tenantCompanyId}
          deviceSecret={deviceSecret}
          clearSecret={() => setDeviceSecret(null)}
        />
      )}
    </div>
  );
}

function SubmitForm({
  title,
  eyebrow,
  children,
  submit,
  disabled,
}: {
  title: string;
  eyebrow: string;
  children: ReactNode;
  submit: (values: Record<string, FormDataEntryValue>) => Promise<void>;
  disabled: boolean;
}) {
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await submit(Object.fromEntries(new FormData(event.currentTarget).entries()));
  }
  return (
    <form className="gmao-form-card" onSubmit={onSubmit}>
      <header><small>{eyebrow}</small><h3>{title}</h3></header>
      <div>{children}</div>
      <button disabled={disabled}>Enregistrer</button>
    </form>
  );
}

function Hierarchy({
  data,
  post,
  disabled,
}: {
  data: GmaoData;
  post: (payload: Record<string, unknown>) => Promise<unknown>;
  disabled: boolean;
}) {
  const [rfidSearch, setRfidSearch] = useState("");
  const located = useMemo(
    () =>
      rfidSearch.trim()
        ? data.assets.find(
            (asset) =>
              String(asset.rfidTag || "").toLowerCase() ===
              rfidSearch.trim().toLowerCase(),
          )
        : null,
    [data.assets, rfidSearch],
  );
  const roots = data.assets.filter((asset) => !asset.parentAssetId);
  return (
    <>
      <section className="gmao-kpi-strip">
        <Metric value={data.assets.length} label="Équipements" />
        <Metric value={roots.length} label="Racines techniques" />
        <Metric
          value={data.assets.filter((asset) => asset.parentAssetId).length}
          label="Sous-ensembles"
        />
        <Metric
          value={data.assets.filter((asset) => asset.rfidTag).length}
          label="Tags RFID affectés"
        />
      </section>
      <div className="gmao-two-columns">
        <SubmitForm
          eyebrow="STRUCTURE TECHNIQUE"
          title="Positionner un équipement"
          disabled={disabled}
          submit={async (values) => {
            await post({ action: "updateHierarchy", ...values });
          }}
        >
          <label>Équipement<select name="assetId" required><option value="">Choisir</option>{data.assets.map((asset) => <option key={asset.id} value={asset.id}>{String(asset.uniqueCode)} · {String(asset.name)}</option>)}</select></label>
          <label>Équipement parent<select name="parentAssetId"><option value="">Aucun · racine</option>{data.assets.map((asset) => <option key={asset.id} value={asset.id}>{String(asset.name)}</option>)}</select></label>
          <label>Emplacement fonctionnel<input name="functionalLocation" placeholder="USINE/ATELIER/LIGNE-01" /></label>
          <label>Criticité<select name="criticality"><option value="low">Faible</option><option value="medium">Moyenne</option><option value="high">Haute</option><option value="critical">Critique</option></select></label>
          <label>Tag RFID<input name="rfidTag" placeholder="RFID-CAETANO-0001" /></label>
        </SubmitForm>
        <section className="gmao-panel">
          <header><small>LECTURE RFID</small><h3>Identifier une machine</h3></header>
          <label className="gmao-rfid-search">Tag RFID<input value={rfidSearch} onChange={(event) => setRfidSearch(event.target.value)} placeholder="Scanner ou saisir le tag" /></label>
          {rfidSearch && (
            located ? (
              <div className="gmao-rfid-result">
                <span>✓</span>
                <div><b>{String(located.name)}</b><small>{String(located.uniqueCode)} · {String(located.functionalLocation || "Emplacement non défini")}</small></div>
              </div>
            ) : <p className="gmao-empty-copy">Aucun équipement ne correspond à ce tag.</p>
          )}
        </section>
      </div>
      <section className="gmao-panel">
        <header><small>ARBORESCENCE</small><h3>Structure fonctionnelle du parc</h3></header>
        <div className="gmao-tree">
          {roots.map((root) => (
            <article key={root.id}>
              <div><span>◇</span><b>{String(root.name)}</b><small>{String(root.functionalLocation || root.uniqueCode)} · {display(root.criticality)}</small></div>
              <div>
                {data.assets.filter((asset) => Number(asset.parentAssetId) === root.id).map((child) => (
                  <div key={child.id}><span>↳</span><b>{String(child.name)}</b><small>{String(child.functionalLocation || child.uniqueCode)}</small></div>
                ))}
              </div>
            </article>
          ))}
          {!roots.length && <p className="gmao-empty-copy">Aucune racine technique définie.</p>}
        </div>
      </section>
    </>
  );
}

function Corrective({
  data,
  post,
  disabled,
}: {
  data: GmaoData;
  post: (payload: Record<string, unknown>) => Promise<unknown>;
  disabled: boolean;
}) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const ordres = useSortedPage(data.workOrders, [
    { label: "Référence", field: "reference" },
    { label: "Équipement", field: "assetId" },
    { label: "Objet", field: "title" },
    { label: "Origine", field: "source" },
    { label: "Priorité", field: "priority" },
    { label: "Statut", field: "status" },
    { label: "Arrêt", field: "downtimeMinutes" },
    { label: "Coût", field: "laborCostXof" },
    { label: "" },
  ]);
  const selected = byId(data.workOrders, selectedId);
  const selectedAsset = selected ? byId(data.assets, selected.assetId) : null;
  const selectedPhoto = selected
    ? (data.ticketAttachments || []).find(
        (attachment) => Number(attachment.entityId) === selected.id,
      )
    : null;
  const open = data.workOrders.filter(
    (row) => !["completed", "cancelled"].includes(String(row.status)),
  );
  return (
    <>
      <section className="gmao-kpi-strip">
        <Metric value={open.length} label="Ordres ouverts" />
        <Metric value={open.filter((row) => row.priority === "critical").length} label="Urgences critiques" tone="red" />
        <Metric value={data.kpis.failureCount} label="Pannes clôturées" />
        <Metric value={money(data.kpis.maintenanceCostXof)} label="Coût cumulé" />
      </section>
      <div className="gmao-two-columns corrective-layout">
        <SubmitForm
          eyebrow="NOUVELLE DEMANDE"
          title="Déclarer une panne"
          disabled={disabled}
          submit={async (values) => {
            await post({ action: "createWorkOrder", workType: "corrective", ...values });
          }}
        >
          <label>Équipement<select name="assetId" required><option value="">Choisir</option>{data.assets.map((asset) => <option key={asset.id} value={asset.id}>{String(asset.name)}</option>)}</select></label>
          <label>Objet<input name="title" required placeholder="Décrire la panne" /></label>
          <label>Priorité<select name="priority"><option value="normal">Normale</option><option value="high">Haute</option><option value="critical">Critique</option></select></label>
          <label>Technicien / responsable<input name="assignedTo" /></label>
          <label className="wide">Description<textarea name="description" rows={4} /></label>
        </SubmitForm>
        {selected ? (
          <SubmitForm
            eyebrow={String(selected.reference)}
            title="Diagnostic, réparation & coûts"
            disabled={disabled}
            submit={async (values) => {
              await post({ action: "updateWorkOrder", workOrderId: selected.id, ...values });
            }}
          >
            {selected.source === "public_qr" && (
              <section className="gmao-qr-ticket">
                <div>
                  <span>QR ATELIER</span>
                  <b>Signalé par {String(selected.reporterName || "un utilisateur terrain")}</b>
                  <small>{String(selected.reporterContact || "Contact non renseigné")} · Intervention #{String(selected.interventionId || "—")}</small>
                </div>
                {selectedPhoto && <a href={String(selectedPhoto.url)} target="_blank">Voir la photo ↗</a>}
                {selected.trackingToken && selectedAsset?.qrToken && (
                  <a href={`/equipment/${selectedAsset.qrToken}?ticket=${selected.trackingToken}`} target="_blank">Ouvrir le suivi public ↗</a>
                )}
                {Number(selected.feedbackRating) > 0 && (
                  <p><b>{"★".repeat(Number(selected.feedbackRating))}{"☆".repeat(5 - Number(selected.feedbackRating))}</b>{selected.feedbackComment ? ` · ${String(selected.feedbackComment)}` : ""}</p>
                )}
              </section>
            )}
            <label>Statut<select name="status" defaultValue={String(selected.status)}><option value="reported">Déclarée</option><option value="acknowledged">Prise en compte</option><option value="planned">Planifiée</option><option value="in_progress">En cours</option><option value="waiting_parts">Attente pièces</option><option value="completed">Terminée</option><option value="cancelled">Annulée</option></select></label>
            <label>Responsable<input name="assignedTo" defaultValue={String(selected.assignedTo || "")} /></label>
            <label>Mode de défaillance<input name="failureMode" defaultValue={String(selected.failureMode || "")} /></label>
            <label>Cause racine<textarea name="rootCause" defaultValue={String(selected.rootCause || "")} /></label>
            <label>Solution apportée<textarea name="resolution" defaultValue={String(selected.resolution || "")} /></label>
            <label>Temps de réparation (min)<input type="number" name="laborMinutes" defaultValue={Number(selected.laborMinutes || 0)} /></label>
            <label>Coût main-d’œuvre<input type="number" name="laborCostXof" defaultValue={Number(selected.laborCostXof || 0)} /></label>
            <label>Coût externe<input type="number" name="externalCostXof" defaultValue={Number(selected.externalCostXof || 0)} /></label>
          </SubmitForm>
        ) : (
          <section className="gmao-panel gmao-selection-empty"><span>↙</span><h3>Sélectionnez un ordre</h3><p>Le diagnostic, les temps et les coûts apparaîtront ici.</p></section>
        )}
      </div>
      <section className="gmao-panel">
        <header><small>CYCLE CORRECTIF</small><h3>Ordres de maintenance</h3></header>
        <div className="gmao-table-wrap">
          <table className="gmao-table">
            <SortableHead {...ordres} />
            <tbody>{ordres.rows.map((row) => (
              <tr key={row.id}>
                <td><b>{String(row.reference)}</b><small>{date(row.reportedAt)}</small></td>
                <td>{String(byId(data.assets, row.assetId)?.name || "—")}</td>
                <td>{String(row.title)}</td>
                <td>{row.source === "public_qr" ? <span className="gmao-source-qr">QR atelier</span> : "Interne"}</td>
                <td><Status value={row.priority} /></td>
                <td><Status value={row.status} /></td>
                <td>{duration(row.downtimeMinutes)}</td>
                <td>{money(Number(row.laborCostXof) + Number(row.partsCostXof) + Number(row.externalCostXof))}</td>
                <td><button onClick={() => setSelectedId(row.id)}>Ouvrir</button></td>
              </tr>
            ))}</tbody>
          </table>
          <TablePager {...ordres} />
          {!data.workOrders.length && <p className="gmao-empty-copy">Aucun ordre de maintenance.</p>}
        </div>
      </section>
    </>
  );
}

function Spares({
  data,
  post,
  disabled,
}: {
  data: GmaoData;
  post: (payload: Record<string, unknown>) => Promise<unknown>;
  disabled: boolean;
}) {
  const stocks = useSortedPage(data.inventory, [
    { label: "Référence", field: "sku" },
    { label: "Article", field: "name" },
    { label: "Stock", field: "quantity" },
    { label: "Réservé", field: "reservedQuantity" },
    { label: "Disponible" },
    { label: "Seuil", field: "minimumStock" },
    { label: "Valeur", field: "unitCostXof" },
  ]);
  const commandes = useSortedPage(data.purchaseOrders, [
    { label: "Commande", field: "number" },
    { label: "Article", field: "inventoryItemId" },
    { label: "Fournisseur", field: "supplierId" },
    { label: "Demandé", field: "requestedQuantity" },
    { label: "Reçu", field: "receivedQuantity" },
    { label: "Statut", field: "status" },
    { label: "" },
  ]);
  return (
    <>
      <section className="gmao-kpi-strip">
        <Metric value={data.inventory.length} label="Références" />
        <Metric value={data.inventory.filter((row) => Number(row.quantity) - Number(row.reservedQuantity) <= Number(row.minimumStock)).length} label="Sous le seuil" tone="red" />
        <Metric value={data.purchaseOrders.filter((row) => !["received", "cancelled"].includes(String(row.status))).length} label="Commandes ouvertes" />
        <Metric value={data.movements.length} label="Mouvements tracés" />
      </section>
      <div className="gmao-form-grid">
        <SubmitForm eyebrow="MAGASIN" title="Créer une pièce" disabled={disabled} submit={async (values) => { await post({ action: "createInventoryItem", ...values }); }}>
          <label>Référence<input name="sku" required /></label><label>Désignation<input name="name" required /></label><label>Stock initial<input name="quantity" type="number" min="0" /></label><label>Seuil minimum<input name="minimumStock" type="number" min="0" /></label><label>Coût unitaire<input name="unitCostXof" type="number" min="0" /></label><label>Emplacement<input name="location" /></label>
        </SubmitForm>
        <SubmitForm eyebrow="MOUVEMENT" title="Entrée, sortie ou réservation" disabled={disabled} submit={async (values) => { await post({ action: "moveStock", ...values }); }}>
          <label>Article<select name="inventoryItemId" required><option value="">Choisir</option>{data.inventory.map((item) => <option key={item.id} value={item.id}>{String(item.sku)} · {String(item.name)}</option>)}</select></label><label>Type<select name="movementType"><option value="out">Sortie</option><option value="in">Entrée</option><option value="reserve">Réserver</option><option value="release">Libérer</option></select></label><label>Quantité<input name="quantity" type="number" min="1" required /></label><label>Ordre de maintenance<select name="workOrderId"><option value="">Aucun</option>{data.workOrders.filter((row) => !["completed", "cancelled"].includes(String(row.status))).map((row) => <option key={row.id} value={row.id}>{String(row.reference)} · {String(row.title)}</option>)}</select></label><label>Note<input name="note" /></label>
        </SubmitForm>
        <SubmitForm eyebrow="NOMENCLATURE" title="Lier une pièce à une machine" disabled={disabled} submit={async (values) => { await post({ action: "addSparePart", ...values }); }}>
          <label>Équipement<select name="assetId" required><option value="">Choisir</option>{data.assets.map((asset) => <option key={asset.id} value={asset.id}>{String(asset.name)}</option>)}</select></label><label>Pièce<select name="inventoryItemId" required><option value="">Choisir</option>{data.inventory.map((item) => <option key={item.id} value={item.id}>{String(item.name)}</option>)}</select></label><label>Quantité recommandée<input name="recommendedQuantity" type="number" min="1" defaultValue="1" /></label><label>Criticité<select name="criticality"><option value="medium">Moyenne</option><option value="high">Haute</option><option value="critical">Critique</option></select></label>
        </SubmitForm>
        <SubmitForm eyebrow="FOURNISSEUR" title="Créer un fournisseur" disabled={disabled} submit={async (values) => { await post({ action: "createSupplier", ...values }); }}>
          <label>Nom<input name="name" required /></label><label>Contact<input name="contactName" /></label><label>E-mail<input type="email" name="email" /></label><label>Téléphone<input name="phone" /></label>
        </SubmitForm>
        <SubmitForm eyebrow="ACHAT" title="Commander une pièce" disabled={disabled} submit={async (values) => { await post({ action: "createPurchaseRequest", ...values }); }}>
          <label>Fournisseur<select name="supplierId" required><option value="">Choisir</option>{data.suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{String(supplier.name)}</option>)}</select></label><label>Article<select name="inventoryItemId" required><option value="">Choisir</option>{data.inventory.map((item) => <option key={item.id} value={item.id}>{String(item.name)}</option>)}</select></label><label>Quantité<input name="requestedQuantity" type="number" min="1" required /></label><label>Coût unitaire<input name="unitCostXof" type="number" min="0" /></label><label>Date attendue<input name="expectedDate" type="date" /></label>
        </SubmitForm>
      </div>
      <section className="gmao-panel">
        <header><small>STOCK TENANTISÉ</small><h3>Disponibilité des pièces</h3></header>
        <div className="gmao-table-wrap"><table className="gmao-table"><SortableHead {...stocks} /><tbody>{stocks.rows.map((row) => { const available = Number(row.quantity) - Number(row.reservedQuantity); return <tr key={row.id}><td><b>{String(row.sku)}</b></td><td>{String(row.name)}</td><td>{Number(row.quantity)}</td><td>{Number(row.reservedQuantity)}</td><td><Status value={available <= Number(row.minimumStock) ? "critical" : "active"} /> {available}</td><td>{Number(row.minimumStock)}</td><td>{money(Number(row.quantity) * Number(row.unitCostXof))}</td></tr>; })}</tbody></table><TablePager {...stocks} /></div>
      </section>
      <section className="gmao-panel">
        <header><small>COMMANDES FOURNISSEURS</small><h3>Réceptions et réapprovisionnements</h3></header>
        <div className="gmao-table-wrap"><table className="gmao-table"><SortableHead {...commandes} /><tbody>{commandes.rows.map((row) => <tr key={row.id}><td><b>{String(row.number)}</b></td><td>{String(byId(data.inventory, row.inventoryItemId)?.name || row.title)}</td><td>{String(byId(data.suppliers, row.supplierId)?.name || "—")}</td><td>{Number(row.requestedQuantity)}</td><td>{Number(row.receivedQuantity)}</td><td><Status value={row.status} /></td><td>{!["received", "cancelled"].includes(String(row.status)) && <button disabled={disabled} onClick={() => void post({ action: "receivePurchase", purchaseOrderId: row.id, quantity: Math.max(1, Number(row.requestedQuantity) - Number(row.receivedQuantity)) })}>Réceptionner le solde</button>}</td></tr>)}</tbody></table><TablePager {...commandes} /></div>
      </section>
    </>
  );
}

function Performance({
  data,
  post,
  disabled,
}: {
  data: GmaoData;
  post: (payload: Record<string, unknown>) => Promise<unknown>;
  disabled: boolean;
}) {
  const couts = useSortedPage(data.workOrders, [
    { label: "Ordre", field: "reference" },
    { label: "Équipement", field: "assetId" },
    { label: "Main-d’œuvre", field: "laborCostXof" },
    { label: "Pièces", field: "partsCostXof" },
    { label: "Externe", field: "externalCostXof" },
    { label: "Total" },
  ]);
  return (
    <>
      <section className="gmao-performance-hero">
        <Metric value={duration(data.kpis.mtbfMinutes)} label="MTBF" />
        <Metric value={duration(data.kpis.mttrMinutes)} label="MTTR" />
        <Metric value={`${data.kpis.availability}%`} label="Disponibilité" />
        <Metric value={`${data.kpis.oee}%`} label="TRS" tone={data.kpis.oee && data.kpis.oee < 60 ? "red" : ""} />
        <Metric value={`${data.kpis.plannedMaintenanceRate}%`} label="Maintenance planifiée" />
        <Metric value={money(data.kpis.maintenanceCostXof)} label="Coûts maintenance" />
      </section>
      <div className="gmao-two-columns">
        <SubmitForm eyebrow="DONNÉES DE PRODUCTION" title="Alimenter le TRS" disabled={disabled} submit={async (values) => { await post({ action: "addProductionReading", ...values }); }}>
          <label>Équipement<select name="assetId" required><option value="">Choisir</option>{data.assets.map((asset) => <option key={asset.id} value={asset.id}>{String(asset.name)}</option>)}</select></label>
          <label>Début de période<input name="periodStart" type="datetime-local" required /></label>
          <label>Fin de période<input name="periodEnd" type="datetime-local" required /></label>
          <label>Temps requis (minutes)<input name="plannedMinutes" type="number" min="1" required /></label>
          <label>Temps d’arrêt (minutes)<input name="downtimeMinutes" type="number" min="0" /></label>
          <label>Production totale<input name="totalUnits" type="number" min="1" required /></label>
          <label>Production conforme<input name="goodUnits" type="number" min="0" required /></label>
          <label>Cycle idéal (secondes/unité)<input name="idealCycleSeconds" type="number" min="1" required /></label>
        </SubmitForm>
        <section className="gmao-panel oee-breakdown">
          <header><small>DÉCOMPOSITION DU TRS</small><h3>Disponibilité × Performance × Qualité</h3></header>
          <OeeBar label="Disponibilité" value={data.kpis.oeeAvailability} />
          <OeeBar label="Performance" value={data.kpis.oeePerformance} />
          <OeeBar label="Qualité" value={data.kpis.oeeQuality} />
          <div className="oee-total"><span>TRS consolidé</span><b>{data.kpis.oee}%</b></div>
        </section>
      </div>
      <section className="gmao-panel">
        <header><small>ANALYSE DES COÛTS</small><h3>Coût complet par ordre de maintenance</h3></header>
        <div className="gmao-table-wrap"><table className="gmao-table"><SortableHead {...couts} /><tbody>{couts.rows.map((row) => { const total = Number(row.laborCostXof) + Number(row.partsCostXof) + Number(row.externalCostXof); return <tr key={row.id}><td><b>{String(row.reference)}</b></td><td>{String(byId(data.assets, row.assetId)?.name || "—")}</td><td>{money(row.laborCostXof)}</td><td>{money(row.partsCostXof)}</td><td>{money(row.externalCostXof)}</td><td><b>{money(total)}</b></td></tr>; })}</tbody></table><TablePager {...couts} /></div>
      </section>
    </>
  );
}

function Connectivity({
  data,
  post,
  disabled,
  deviceSecret,
  clearSecret,
}: {
  data: GmaoData;
  post: (payload: Record<string, unknown>) => Promise<unknown>;
  disabled: boolean;
  deviceSecret: { code: string; token: string } | null;
  clearSecret: () => void;
}) {
  return (
    <>
      {deviceSecret && (
        <section className="gmao-secret">
          <div><small>JETON AFFICHÉ UNE SEULE FOIS</small><h3>Connexion du capteur {deviceSecret.code}</h3><p>Conservez ce jeton dans le système source. Il ne pourra pas être relu.</p></div>
          <code>{deviceSecret.token}</code>
          <button onClick={clearSecret}>J’ai enregistré le jeton</button>
        </section>
      )}
      <section className="gmao-kpi-strip">
        <Metric value={data.assets.filter((asset) => asset.qrToken).length} label="QR actifs" />
        <Metric value={data.assets.filter((asset) => asset.rfidTag).length} label="RFID affectés" />
        <Metric value={data.devices.length} label="Capteurs configurés" />
        <Metric value={data.devices.filter((device) => device.lastSeenAt).length} label="Capteurs ayant transmis" />
      </section>
      <div className="gmao-form-grid">
        <SubmitForm eyebrow="RFID" title="Affecter un tag" disabled={disabled} submit={async (values) => { await post({ action: "updateHierarchy", ...values }); }}>
          <label>Équipement<select name="assetId" required><option value="">Choisir</option>{data.assets.map((asset) => <option key={asset.id} value={asset.id}>{String(asset.name)}</option>)}</select></label><label>Identifiant RFID<input name="rfidTag" required placeholder="EPC / UID du tag" /></label>
        </SubmitForm>
        <SubmitForm eyebrow="IOT" title="Connecter un capteur" disabled={disabled} submit={async (values) => { await post({ action: "createIotDevice", ...values }); }}>
          <label>Équipement<select name="assetId" required><option value="">Choisir</option>{data.assets.map((asset) => <option key={asset.id} value={asset.id}>{String(asset.name)}</option>)}</select></label><label>Nom du capteur<input name="name" required /></label><label>Code appareil<input name="code" placeholder="Généré si vide" /></label><label>Mesure<input name="metric" required placeholder="température, vibration…" /></label><label>Unité<input name="unit" placeholder="°C, mm/s, bar…" /></label><label>Seuil minimum<input name="thresholdMin" type="number" step="any" /></label><label>Seuil maximum<input name="thresholdMax" type="number" step="any" /></label>
        </SubmitForm>
        <SubmitForm eyebrow="TEST DE MESURE" title="Enregistrer un relevé" disabled={disabled} submit={async (values) => { await post({ action: "recordSensorReading", ...values }); }}>
          <label>Capteur<select name="deviceId" required><option value="">Choisir</option>{data.devices.map((device) => <option key={device.id} value={device.id}>{String(device.name)} · {String(device.metric)}</option>)}</select></label><label>Valeur<input name="value" type="number" step="any" required /></label><label>Date<input name="capturedAt" type="datetime-local" /></label>
        </SubmitForm>
      </div>
      <section className="gmao-panel">
        <header><small>PARC CONNECTÉ</small><h3>Capteurs et dernières mesures</h3></header>
        <div className="gmao-device-grid">{data.devices.map((device) => {
          const latest = data.readings.find((reading) => Number(reading.deviceId) === device.id);
          return <article key={device.id}><header><span>⌁</span><div><b>{String(device.name)}</b><small>{String(device.code)} · {String(byId(data.assets, device.assetId)?.name || "—")}</small></div><Status value={device.status} /></header><strong>{latest ? `${String(latest.value)} ${String(device.unit)}` : "Aucune donnée"}</strong><p>{String(device.metric)} · dernière communication {date(device.lastSeenAt)}</p><small>Plage : {String(device.thresholdMin || "—")} à {String(device.thresholdMax || "—")} {String(device.unit)}</small></article>;
        })}</div>
      </section>
      <section className="gmao-panel">
        <header><small>API CAPTEUR</small><h3>Protocole d’intégration</h3></header>
        <pre className="gmao-api-example">{`POST /api/erp/gmao/ingest
Authorization: Bearer <jeton>
Content-Type: application/json

{
  "deviceCode": "IOT-...",
  "value": 42.6,
  "capturedAt": "2026-07-25T12:00:00Z"
}`}</pre>
      </section>
    </>
  );
}

function Metric({
  value,
  label: metricLabel,
  tone = "",
}: {
  value: string | number;
  label: string;
  tone?: string;
}) {
  return <article className={tone}><b>{value}</b><span>{metricLabel}</span></article>;
}

function Status({ value }: { value: unknown }) {
  return <span className={`gmao-status status-${String(value)}`}>{display(value)}</span>;
}

function OeeBar({ label: barLabel, value }: { label: string; value: number }) {
  return (
    <div className="oee-row">
      <div><span>{barLabel}</span><b>{value}%</b></div>
      <i><span style={{ width: `${Math.min(100, value)}%` }} /></i>
    </div>
  );
}
