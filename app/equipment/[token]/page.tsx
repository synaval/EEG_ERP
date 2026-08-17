"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import "../../crm/design-system.css";
import "./equipment.css";

type Equipment = {
  uniqueCode: string;
  name: string;
  assetType: string;
  manufacturer: string;
  model: string;
  serialNumber: string;
  location: string;
  publicStatus: string;
  lastControlAt: string;
  nextControlAt: string;
  controlName: string;
  reportHash: string;
  hasReport: boolean;
};

type Ticket = {
  reference: string;
  title: string;
  description: string;
  priority: string;
  status: string;
  assignedTo: string;
  reporterName: string;
  dueDate: string;
  reportedAt: string;
  acknowledgedAt: string;
  startedAt: string;
  restoredAt: string;
  completedAt: string;
  resolution: string;
  feedbackRating: number;
  feedbackComment: string;
  feedbackAt: string;
  trackingToken: string;
  hasPhoto: boolean;
};

const copy: Record<string, [string, string]> = {
  valid: ["Contrôle à jour", "Cet équipement dispose d’un contrôle valide."],
  due_soon: [
    "Échéance prochaine",
    "Le contrôle reste valide mais arrive bientôt à échéance.",
  ],
  reservations: [
    "Valide avec réserves",
    "Des observations sont consignées dans le rapport de contrôle.",
  ],
  expired: [
    "Contrôle expiré",
    "La date de validité du dernier contrôle est dépassée.",
  ],
  non_compliant: [
    "Équipement non conforme",
    "Une non-conformité critique empêche la validation du contrôle.",
  ],
  unknown: [
    "Statut non vérifié",
    "Aucun contrôle réglementaire validé n’est disponible.",
  ],
  scheduled_pending: [
    "Contrôle programmé",
    "Aucun contrôle n’est encore validé ; la prochaine intervention est déjà planifiée.",
  ],
};

const ticketLabels: Record<string, string> = {
  reported: "Déclarée",
  acknowledged: "Prise en compte",
  planned: "Planifiée",
  in_progress: "En cours",
  waiting_parts: "Attente de pièces",
  completed: "Terminée",
  closed: "Clôturée",
  cancelled: "Annulée",
  low: "Faible",
  normal: "Normale",
  high: "Haute",
  critical: "Critique",
};

const date = (value: string, withTime = false) =>
  value
    ? new Date(value).toLocaleString("fr-FR", {
        ...(withTime ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "long" }),
        timeZone: "Africa/Dakar",
      })
    : "—";

export default function EquipmentPublicPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const [token, setToken] = useState("");
  const [data, setData] = useState<Equipment | null>(null);
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [trackingUrl, setTrackingUrl] = useState("");
  const [modal, setModal] = useState<"report" | "incident" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [modalError, setModalError] = useState("");
  const [notice, setNotice] = useState("");
  const [rating, setRating] = useState(0);
  const [photoPreview, setPhotoPreview] = useState("");

  useEffect(() => {
    void params.then((value) => setToken(value.token));
  }, [params]);

  useEffect(() => {
    if (!token) return;
    if ("serviceWorker" in navigator)
      void navigator.serviceWorker.register("/sw.js");
    void fetch(`/api/public/equipment/${token}`)
      .then(async (response) => ({ ok: response.ok, body: await response.json() }))
      .then(({ ok, body }) =>
        ok
          ? setData(body.equipment)
          : setError(body.error || "Équipement introuvable"),
      )
      .catch(() => setError("Service indisponible"));
    const tracking = new URLSearchParams(window.location.search).get("ticket");
    if (tracking) {
      const url = `${window.location.origin}/equipment/${token}?ticket=${tracking}`;
      void fetch(
        `/api/public/equipment/${token}/tickets?tracking=${encodeURIComponent(tracking)}`,
      )
        .then(async (response) => ({ ok: response.ok, body: await response.json() }))
        .then(({ ok, body }) => {
          if (ok) {
            setTicket(body.ticket);
            setTrackingUrl(url);
          }
          else setNotice(body.error || "Le ticket de suivi est introuvable.");
        })
        .catch(() => setNotice("Le suivi du ticket est momentanément indisponible."));
    }
  }, [token]);

  const shareText = useMemo(
    () =>
      ticket && trackingUrl
        ? `${ticket.reference} — ${ticket.title}. Suivre l’intervention EEG : ${trackingUrl}`
        : "",
    [ticket, trackingUrl],
  );

  async function openReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setModalError("");
    const values = new FormData(event.currentTarget);
    const popup = window.open("", "_blank");
    const response = await fetch(`/api/public/equipment/${token}/report`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ agentCode: values.get("agentCode") }),
    });
    setBusy(false);
    if (!response.ok) {
      popup?.close();
      const body = await response.json().catch(() => ({}));
      setModalError(body.error || "Accès au rapport refusé");
      return;
    }
    const objectUrl = URL.createObjectURL(await response.blob());
    if (popup) popup.location.href = objectUrl;
    else window.location.href = objectUrl;
    setModal(null);
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
  }

  async function reportIncident(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setModalError("");
    const response = await fetch(`/api/public/equipment/${token}/tickets`, {
      method: "POST",
      body: new FormData(event.currentTarget),
    });
    const body = await response.json().catch(() => ({}));
    setBusy(false);
    if (!response.ok) {
      setModalError(body.error || "Le signalement n’a pas pu être transmis");
      return;
    }
    setTicket(body.ticket);
    setTrackingUrl(body.trackingUrl);
    window.history.replaceState(
      {},
      "",
      `/equipment/${token}?ticket=${body.ticket.trackingToken}`,
    );
    setPhotoPreview("");
    setModal(null);
    setNotice(
      body.photoWarning ||
        `${body.ticket.reference} a été créé dans la GMAO et ajouté aux interventions à traiter.`,
    );
  }

  async function sendFeedback(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ticket || !rating) return;
    setBusy(true);
    setModalError("");
    const values = new FormData(event.currentTarget);
    const response = await fetch(
      `/api/public/equipment/${token}/tickets/${ticket.trackingToken}/feedback`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, comment: values.get("comment") }),
      },
    );
    const body = await response.json().catch(() => ({}));
    setBusy(false);
    if (!response.ok) {
      setModalError(body.error || "L’avis n’a pas pu être transmis");
      return;
    }
    setTicket({
      ...ticket,
      feedbackRating: body.rating,
      feedbackComment: body.comment,
      feedbackAt: body.feedbackAt,
    });
    setNotice("Merci, votre avis a été transmis à l’équipe d’intervention.");
  }

  async function copyTrackingLink() {
    await navigator.clipboard.writeText(trackingUrl);
    setNotice("Lien de suivi copié.");
  }

  if (!data)
    return (
      <main className="asset-fallback">
        <img
          src="/assets/exploit-logo-transparent.png"
          alt="Exploit Engineering"
        />
        <h1>{error || "Vérification du contrôle…"}</h1>
        {error && (
          <p>
            Contactez Exploit Engineering pour vérifier l’identifiant du
            macaron.
          </p>
        )}
      </main>
    );

  const status = copy[data.publicStatus] || copy.unknown;
  const timeline = ticket
    ? [
        ["Signalement reçu", ticket.reportedAt, true],
        ["Pris en compte", ticket.acknowledgedAt, Boolean(ticket.acknowledgedAt)],
        ["Intervention en cours", ticket.startedAt, Boolean(ticket.startedAt)],
        ["Équipement rétabli", ticket.restoredAt, Boolean(ticket.restoredAt)],
        ["Intervention terminée", ticket.completedAt, Boolean(ticket.completedAt)],
      ]
    : [];

  return (
    <main className="asset-public">
      <header>
        <img
          src="/assets/exploit-logo-transparent.png"
          alt="Exploit Engineering Group"
        />
        <div>
          <span>FICHE ÉQUIPEMENT</span>
          <small>QR sécurisé · PWA terrain</small>
        </div>
      </header>

      {notice && <div className="public-notice" role="status">✓ {notice}</div>}

      <section className={`asset-status ${data.publicStatus}`}>
        <div className="status-icon">
          {["valid", "due_soon", "reservations"].includes(data.publicStatus)
            ? "✓"
            : data.publicStatus === "scheduled_pending"
              ? "◷"
              : "!"}
        </div>
        <div>
          <small>STATUT DU CONTRÔLE</small>
          <h1>{status[0]}</h1>
          <p>{status[1]}</p>
        </div>
      </section>

      <section className="asset-identity">
        <img
          src={`/api/public/equipment/${token}/qr`}
          alt="QR code de vérification"
        />
        <div>
          <small>ÉQUIPEMENT IDENTIFIÉ</small>
          <h2>{data.name}</h2>
          <p>
            {[data.manufacturer, data.model, data.assetType]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <dl>
            <div>
              <dt>ID équipement</dt>
              <dd>{data.uniqueCode || "Non renseigné"}</dd>
            </div>
            <div>
              <dt>N° de série</dt>
              <dd>{data.serialNumber || "Non renseigné"}</dd>
            </div>
            <div>
              <dt>Localisation</dt>
              <dd>{data.location || "Non renseignée"}</dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="control-proof">
        <div className="proof-grid">
          <article><small>CONTRÔLE</small><b>{data.controlName}</b></article>
          <article><small>DERNIER CONTRÔLE</small><b>{date(data.lastControlAt)}</b></article>
          <article><small>PROCHAINE ÉCHÉANCE</small><b>{date(data.nextControlAt)}</b></article>
          <article><small>TRAÇABILITÉ</small><b>{data.reportHash ? "Dossier intègre" : "À compléter"}</b></article>
        </div>
        <div className="hash">
          <small>EMPREINTE D’INTÉGRITÉ SHA-256</small>
          <code>{data.reportHash || "Aucune empreinte"}</code>
        </div>
      </section>

      <section className="public-actions">
        <div>
          <small>QUE SOUHAITEZ-VOUS FAIRE ?</small>
          <h2>Accéder au dossier ou signaler un problème</h2>
          <p>
            Le rapport complet est réservé aux agents habilités. Tout
            signalement devient immédiatement un ticket GMAO et une
            intervention à suivre.
          </p>
        </div>
        <div className="action-buttons">
          <button
            className="report-action"
            disabled={!data.hasReport}
            onClick={() => {
              setModalError("");
              setModal("report");
            }}
          >
            <span>▧</span>
            <b>Voir le rapport complet</b>
            <small>{data.hasReport ? "Code agent requis" : "Aucun rapport validé"}</small>
          </button>
          <button
            className="incident-action"
            onClick={() => {
              setModalError("");
              setModal("incident");
            }}
          >
            <span>!</span>
            <b>Déclarer une panne ou anomalie</b>
            <small>Création immédiate d’un ticket</small>
          </button>
        </div>
      </section>

      {ticket && (
        <section className="ticket-followup" id="suivi">
          <header>
            <div>
              <small>SUIVI D’INTERVENTION</small>
              <h2>{ticket.reference}</h2>
              <p>{ticket.title}</p>
            </div>
            <span className={`ticket-state ${ticket.status}`}>
              {ticketLabels[ticket.status] || ticket.status}
            </span>
          </header>
          <div className="ticket-summary">
            <div><small>Priorité</small><b>{ticketLabels[ticket.priority] || ticket.priority}</b></div>
            <div><small>Responsable EEG</small><b>{ticket.assignedTo || "À affecter"}</b></div>
            <div><small>Échéance cible</small><b>{date(ticket.dueDate)}</b></div>
            <div><small>Déclaré par</small><b>{ticket.reporterName}</b></div>
          </div>
          <div className="ticket-body">
            <div className="ticket-timeline">
              {timeline.map(([label, value, reached], index) => (
                <div className={reached ? "reached" : ""} key={String(label)}>
                  <span>{reached ? "✓" : index + 1}</span>
                  <div><b>{label}</b><small>{value ? date(String(value), true) : "À venir"}</small></div>
                </div>
              ))}
            </div>
            <div className="ticket-detail">
              <b>Description</b>
              <p>{ticket.description}</p>
              {ticket.resolution && <><b>Solution apportée</b><p>{ticket.resolution}</p></>}
              {ticket.hasPhoto && (
                <img
                  src={`/api/public/equipment/${token}/tickets/${ticket.trackingToken}/photo`}
                  alt="Photo jointe au signalement"
                />
              )}
            </div>
          </div>
          <div className="ticket-share">
            <div><b>Partager le suivi</b><small>Le lien permet de revenir sur l’avancement et de donner un avis.</small></div>
            <a href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank">WhatsApp</a>
            <a href={`mailto:?subject=${encodeURIComponent(ticket.reference)}&body=${encodeURIComponent(shareText)}`}>E-mail</a>
            <a href={`sms:?body=${encodeURIComponent(shareText)}`}>SMS</a>
            <button onClick={() => void copyTrackingLink()}>Copier le lien</button>
          </div>
          {["completed", "closed"].includes(ticket.status) && (
            ticket.feedbackAt ? (
              <div className="feedback-done">
                <b>Merci pour votre avis · {"★".repeat(ticket.feedbackRating)}{"☆".repeat(5 - ticket.feedbackRating)}</b>
                {ticket.feedbackComment && <p>{ticket.feedbackComment}</p>}
              </div>
            ) : (
              <form className="feedback-form" onSubmit={sendFeedback}>
                <div>
                  <small>QUALITÉ DE L’INTERVENTION</small>
                  <h3>Êtes-vous satisfait de l’intervention ?</h3>
                </div>
                <div className="stars" aria-label="Noter l’intervention">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button
                      type="button"
                      aria-label={`${value} étoile${value > 1 ? "s" : ""}`}
                      className={value <= rating ? "active" : ""}
                      onClick={() => setRating(value)}
                      key={value}
                    >
                      ★
                    </button>
                  ))}
                </div>
                <textarea name="comment" rows={3} placeholder="Votre commentaire (facultatif)" />
                {modalError && <p className="modal-error">{modalError}</p>}
                <button className="public-primary" disabled={busy || !rating}>
                  {busy ? "Transmission…" : "Envoyer mon avis"}
                </button>
              </form>
            )
          )}
        </section>
      )}

      <section className="asset-info">
        <b>Information publique limitée</b>
        <p>
          Cette page affiche uniquement l’identité sommaire de l’équipement et
          l’état à jour de ses vérifications. Les détails techniques, preuves et
          observations du rapport restent protégés par une habilitation agent.
        </p>
      </section>

      <footer>
        Exploit Engineering Group · Ouakam, Dakar, Sénégal
        <br />
        +221 33 866 04 04 · +221 76 130 19 29 · exploit.engin@gmail.com
      </footer>

      {modal === "report" && (
        <div className="public-modal" role="dialog" aria-modal="true" aria-labelledby="report-title">
          <form onSubmit={openReport}>
            <button className="modal-close" type="button" onClick={() => setModal(null)} aria-label="Fermer">×</button>
            <span className="modal-icon">▧</span>
            <small>ACCÈS PROTÉGÉ</small>
            <h2 id="report-title">Rapport de vérification complet</h2>
            <p>Entrez le code agent attribué par l’administrateur du tenant.</p>
            <label>Code agent<input name="agentCode" type="password" inputMode="text" minLength={6} maxLength={32} autoFocus required /></label>
            {modalError && <p className="modal-error">{modalError}</p>}
            <button className="public-primary" disabled={busy}>
              {busy ? "Vérification…" : "Ouvrir le rapport PDF"}
            </button>
          </form>
        </div>
      )}

      {modal === "incident" && (
        <div className="public-modal" role="dialog" aria-modal="true" aria-labelledby="incident-title">
          <form className="incident-form" onSubmit={reportIncident}>
            <button className="modal-close" type="button" onClick={() => setModal(null)} aria-label="Fermer">×</button>
            <span className="modal-icon alert">!</span>
            <small>SIGNALEMENT TERRAIN</small>
            <h2 id="incident-title">Déclarer une panne ou anomalie</h2>
            <p>L’équipement et son tenant sont déjà identifiés par le QR.</p>
            <input className="honey" name="website" tabIndex={-1} autoComplete="off" />
            <div className="incident-grid">
              <label>ID équipement<input value={data.uniqueCode || data.name} disabled /></label>
              <label>Priorité<select name="priority" defaultValue="normal"><option value="low">Faible</option><option value="normal">Normale</option><option value="high">Haute</option><option value="critical">Critique · arrêt immédiat</option></select></label>
              <label className="wide">Objet<input name="title" minLength={4} placeholder="Ex. Le pont descend par à-coups" required /></label>
              <label>Technicien / responsable<input name="reporterName" placeholder="Nom de la personne sur place" required /></label>
              <label>Contact de suivi<input name="reporterContact" placeholder="Téléphone ou e-mail" /></label>
              <label className="wide">Description<textarea name="description" minLength={10} rows={4} placeholder="Décrivez les symptômes, le contexte et les risques observés…" required /></label>
              <label className="wide photo-field">
                <span>Photo de l’anomalie</span>
                <input
                  name="photo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  capture="environment"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (photoPreview) URL.revokeObjectURL(photoPreview);
                    setPhotoPreview(file ? URL.createObjectURL(file) : "");
                  }}
                />
                {photoPreview && <img src={photoPreview} alt="Aperçu de la photo à joindre" />}
              </label>
            </div>
            {modalError && <p className="modal-error">{modalError}</p>}
            <button className="public-primary" disabled={busy}>
              {busy ? "Création du ticket…" : "Créer le ticket et prévenir l’équipe"}
            </button>
            <small className="form-foot">Le suivi sera disponible par un lien partageable WhatsApp, e-mail ou SMS.</small>
          </form>
        </div>
      )}
    </main>
  );
}
