"use client";

import {
  FormEvent,
  PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import "../../crm/design-system.css";
import "./quote.css";

type Line = {
  id: number;
  description: string;
  quantity: number;
  unit: string;
  unitPriceXof: number;
  vatRate: number;
  lineTotalXof: number;
};
type Quote = {
  number: string;
  title: string;
  status: string;
  subtotalXof: number;
  vatXof: number;
  totalXof: number;
  depositPercent: number;
  dueDate: string;
  notes: string;
  createdAt: string;
  clientName: string;
  companyName: string;
  companyAddress: string;
  lines: Line[];
  decision: {
    decision: string;
    decidedAt: string;
    signerName: string;
    comment: string;
  } | null;
};

const money = (value: number) =>
  `${Number(value || 0).toLocaleString("fr-FR")} FCFA`;
const date = (value: string) =>
  value
    ? new Date(value).toLocaleDateString("fr-FR", {
        dateStyle: "long",
        timeZone: "Africa/Dakar",
      })
    : "Non précisée";

export default function QuotePortal({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const [token, setToken] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"accepted" | "refused" | null>(null);
  const [done, setDone] = useState("");
  const [signed, setSigned] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  useEffect(() => {
    void params.then(({ token: value }) => setToken(value));
  }, [params]);
  useEffect(() => {
    if (!token) return;
    void fetch(`/api/quotes/${token}`)
      .then(async (r) => ({ ok: r.ok, body: await r.json() }))
      .then(({ ok, body }) => {
        if (ok) setQuote(body.quote);
        else setError(body.error || "Devis inaccessible");
      })
      .catch(() => setError("Connexion impossible"));
  }, [token]);
  const point = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const c = canvas.current!;
    const rect = c.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) * c.width) / rect.width,
      y: ((event.clientY - rect.top) * c.height) / rect.height,
    };
  };
  const start = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    drawing.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    const p = point(event);
    const ctx = canvas.current?.getContext("2d");
    ctx?.beginPath();
    ctx?.moveTo(p.x, p.y);
  };
  const draw = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const p = point(event);
    const ctx = canvas.current?.getContext("2d");
    if (ctx) {
      setSigned(true);
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.strokeStyle = "#2d2f32";
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
  };
  const stop = () => {
    drawing.current = false;
  };
  const clear = () => {
    canvas.current
      ?.getContext("2d")
      ?.clearRect(0, 0, canvas.current.width, canvas.current.height);
    setSigned(false);
  };
  async function decide(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mode || !quote) return;
    if (mode === "accepted" && !signed) {
      setError("Veuillez tracer votre signature avant de confirmer.");
      return;
    }
    setBusy(true);
    setError("");
    const values = Object.fromEntries(
      new FormData(event.currentTarget).entries(),
    );
    const payload = {
      decision: mode,
      signerName: values.signerName,
      signerEmail: values.signerEmail,
      comment: values.comment,
      signatureDataUrl:
        mode === "accepted" ? canvas.current?.toDataURL("image/png") : "",
    };
    const response = await fetch(`/api/quotes/${token}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = await response.json();
    if (response.ok) {
      setDone(mode);
      setMode(null);
      setQuote({
        ...quote,
        status: mode,
        decision: {
          decision: mode,
          decidedAt: new Date().toISOString(),
          signerName: String(values.signerName || ""),
          comment: String(values.comment || ""),
        },
      });
    } else setError(body.error || "Décision non enregistrée");
    setBusy(false);
  }
  if (error && !quote)
    return (
      <main className="quote-fallback">
        <img
          src="/assets/exploit-logo-transparent.png"
          alt="Exploit Engineering"
        />
        <h1>Ce devis n’est pas accessible</h1>
        <p>{error}</p>
      </main>
    );
  if (!quote)
    return (
      <main className="quote-fallback">
        <img
          src="/assets/exploit-logo-transparent.png"
          alt="Exploit Engineering"
        />
        <p>Chargement du devis sécurisé…</p>
      </main>
    );
  const closed =
    Boolean(quote.decision) ||
    ["accepted", "refused", "cancelled", "paid"].includes(quote.status);
  return (
    <main className="quote-page">
      <header>
        <img
          src="/assets/exploit-logo-transparent.png"
          alt="Exploit Engineering Group"
        />
        <div>
          <span>PORTAIL CLIENT SÉCURISÉ</span>
          <b>{quote.number}</b>
        </div>
      </header>
      <section className="quote-hero">
        <div>
          <small>PROPOSITION COMMERCIALE</small>
          <h1>{quote.title}</h1>
          <p>
            Préparée pour <b>{quote.companyName || quote.clientName}</b>
            {quote.companyAddress ? ` · ${quote.companyAddress}` : ""}
          </p>
        </div>
        <aside>
          <small>TOTAL TTC</small>
          <strong>{money(quote.totalXof)}</strong>
          <span>Validité : {date(quote.dueDate)}</span>
        </aside>
      </section>
      <section className="quote-card">
        <div className="quote-meta">
          <span>
            <small>DESTINATAIRE</small>
            <b>{quote.clientName}</b>
          </span>
          <span>
            <small>ÉMISSION</small>
            <b>{date(quote.createdAt)}</b>
          </span>
          <span>
            <small>ACOMPTE</small>
            <b>{quote.depositPercent}%</b>
          </span>
          <span>
            <small>STATUT</small>
            <b className={`status ${quote.status}`}>{quote.status}</b>
          </span>
        </div>
        <div className="quote-table">
          <table>
            <thead>
              <tr>
                <th>Prestation</th>
                <th>Qté</th>
                <th>Unité</th>
                <th>Prix unitaire</th>
                <th>TVA</th>
                <th>Total HT</th>
              </tr>
            </thead>
            <tbody>
              {quote.lines.map((line) => (
                <tr key={line.id}>
                  <td>{line.description}</td>
                  <td>{line.quantity}</td>
                  <td>{line.unit}</td>
                  <td>{money(line.unitPriceXof)}</td>
                  <td>{line.vatRate}%</td>
                  <td>{money(line.lineTotalXof)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="quote-total">
          <span>
            Sous-total HT <b>{money(quote.subtotalXof)}</b>
          </span>
          <span>
            TVA <b>{money(quote.vatXof)}</b>
          </span>
          <strong>
            Total TTC <b>{money(quote.totalXof)}</b>
          </strong>
        </div>
        {quote.notes && (
          <article className="quote-notes">
            <small>CONDITIONS & OBSERVATIONS</small>
            <p>{quote.notes}</p>
          </article>
        )}
      </section>
      {closed ? (
        <section className={`decision-result ${quote.status}`}>
          <b>
            {done || quote.status === "accepted"
              ? "Décision enregistrée : devis accepté"
              : "Décision enregistrée : devis refusé"}
          </b>
          <p>
            {quote.status === "accepted"
              ? "L’intervention a été créée automatiquement dans le planning EEG. Notre équipe vous contactera pour confirmer la date."
              : quote.decision?.comment ||
                "Notre équipe commerciale a reçu votre décision."}
          </p>
          <small>
            Traçabilité :{" "}
            {quote.decision ? date(quote.decision.decidedAt) : "enregistrée"}
          </small>
        </section>
      ) : (
        <section className="quote-decision">
          <div>
            <small>VOTRE DÉCISION</small>
            <h2>Valider ou refuser ce devis</h2>
            <p>
              Votre décision est horodatée et devient définitive après
              confirmation.
            </p>
          </div>
          <div className="decision-buttons">
            <button className="accept" onClick={() => setMode("accepted")}>
              Accepter et signer
            </button>
            <button className="refuse" onClick={() => setMode("refused")}>
              Refuser le devis
            </button>
          </div>
        </section>
      )}
      {mode && (
        <div
          className="decision-modal"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setMode(null);
          }}
        >
          <form onSubmit={decide}>
            <header>
              <div>
                <small>
                  {mode === "accepted"
                    ? "ACCEPTATION ÉLECTRONIQUE"
                    : "REFUS DU DEVIS"}
                </small>
                <h2>
                  {mode === "accepted"
                    ? "Signer le devis"
                    : "Préciser votre décision"}
                </h2>
              </div>
              <button type="button" onClick={() => setMode(null)}>
                ×
              </button>
            </header>
            <label>
              Nom complet
              <input name="signerName" required={mode === "accepted"} />
            </label>
            <label>
              E-mail
              <input type="email" name="signerEmail" />
            </label>
            <label>
              {mode === "accepted"
                ? "Commentaire (facultatif)"
                : "Motif du refus"}
              <textarea name="comment" rows={3} required={mode === "refused"} />
            </label>
            {mode === "accepted" && (
              <label>
                Signature manuscrite
                <canvas
                  ref={canvas}
                  width="700"
                  height="180"
                  onPointerDown={start}
                  onPointerMove={draw}
                  onPointerUp={stop}
                  onPointerCancel={stop}
                />
                <button type="button" className="clear" onClick={clear}>
                  Effacer
                </button>
              </label>
            )}
            {error && <p className="form-error">{error}</p>}
            <button
              className={
                mode === "accepted" ? "submit accept" : "submit refuse"
              }
              disabled={busy}
            >
              {busy
                ? "Enregistrement…"
                : mode === "accepted"
                  ? "Confirmer l’acceptation"
                  : "Confirmer le refus"}
            </button>
            <small className="legal">
              En confirmant, vous acceptez l’horodatage de cette décision et la
              conservation de la preuve associée.
            </small>
          </form>
        </div>
      )}
      <footer>
        Exploit Engineering Group · Ouakam, Dakar, Sénégal · +221 33 866 04 04 ·
        exploit.engin@gmail.com
      </footer>
    </main>
  );
}
