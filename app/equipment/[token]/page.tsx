"use client";

import { useEffect, useState } from "react";
import "./equipment.css";

type Equipment = {
  name: string;
  assetType: string;
  manufacturer: string;
  model: string;
  serialNumber: string;
  location: string;
  publicStatus: string;
  lastControlAt: string;
  nextControlAt: string;
  verdict: string;
  controlName: string;
  inspectorName: string;
  reportHash: string;
  hasReport: boolean;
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
const date = (value: string) =>
  value
    ? new Date(value).toLocaleDateString("fr-FR", {
        dateStyle: "long",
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
  const [error, setError] = useState("");
  useEffect(() => {
    void params.then((value) => setToken(value.token));
  }, [params]);
  useEffect(() => {
    if (!token) return;
    void fetch(`/api/public/equipment/${token}`)
      .then(async (r) => ({ ok: r.ok, body: await r.json() }))
      .then(({ ok, body }) =>
        ok
          ? setData(body.equipment)
          : setError(body.error || "Équipement introuvable"),
      )
      .catch(() => setError("Service indisponible"));
  }, [token]);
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
  return (
    <main className="asset-public">
      <header>
        <img
          src="/assets/exploit-logo-transparent.png"
          alt="Exploit Engineering Group"
        />
        <span>VÉRIFICATION PUBLIQUE VGP</span>
      </header>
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
          <small>ÉQUIPEMENT CONTRÔLÉ</small>
          <h2>{data.name}</h2>
          <p>
            {[data.manufacturer, data.model, data.assetType]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <dl>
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
          <article>
            <small>CONTRÔLE</small>
            <b>{data.controlName}</b>
          </article>
          <article>
            <small>DERNIER CONTRÔLE</small>
            <b>{date(data.lastControlAt)}</b>
          </article>
          <article>
            <small>PROCHAINE ÉCHÉANCE</small>
            <b>{date(data.nextControlAt)}</b>
          </article>
          <article>
            <small>CONTRÔLEUR</small>
            <b>{data.inspectorName || "—"}</b>
          </article>
        </div>
        {data.hasReport && (
          <a href={`/api/public/equipment/${token}/report`} target="_blank">
            Consulter le rapport de contrôle PDF
          </a>
        )}
        <div className="hash">
          <small>EMPREINTE D’INTÉGRITÉ SHA-256</small>
          <code>{data.reportHash || "Aucune empreinte"}</code>
        </div>
      </section>
      <section className="asset-info">
        <b>Comment interpréter ce statut ?</b>
        <p>
          Cette page est reliée au dossier de contrôle Exploit Engineering. Le
          QR code du macaron permet de vérifier l’équipement, la dernière
          décision de conformité et l’échéance. Le rapport PDF contient la
          checklist verrouillée et son empreinte d’intégrité.
        </p>
      </section>
      <footer>
        Exploit Engineering Group · Ouakam, Dakar, Sénégal
        <br />
        +221 33 866 04 04 · +221 76 130 19 29 · exploit.engin@gmail.com
      </footer>
    </main>
  );
}
