"use client";

import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import "./pay.css";

type PaymentPageData = { document: { number:string; kind:string; title:string; totalXof:number; depositPercent:number; status:string; dueDate:string }; client?: { name:string; company:string } };

export default function PayPage() {
  const params = useParams<{ token: string }>();
  const search = useSearchParams();
  const [data, setData] = useState<PaymentPageData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  useEffect(() => { fetch(`/api/payments/document?token=${params.token}`).then(r => r.json()).then(setData).catch(() => setError("Document indisponible")); }, [params.token]);
  async function pay() { setLoading(true); setError(""); const r = await fetch("/api/payments/flutterwave", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: params.token }) }); const body = await r.json(); if (body.link) window.location.href = body.link; else { setError(body.error || "Paiement indisponible"); setLoading(false); } }
  const status = search.get("status");
  if (!data) return <main className="pay-shell"><div className="pay-card">{error || "Chargement…"}</div></main>;
  const doc = data.document; const amount = doc.depositPercent ? Math.round(doc.totalXof * doc.depositPercent / 100) : doc.totalXof;
  return <main className="pay-shell"><section className="pay-card"><img src="/assets/exploit-logo-transparent.png" alt="Exploit Engineering" /><span className="secure">PAIEMENT SÉCURISÉ</span><h1>{doc.kind === "quote" ? "Régler votre acompte" : "Régler votre facture"}</h1>{status === "success" && <div className="notice success">Paiement confirmé. Merci.</div>}{status === "failed" && <div className="notice failed">Le paiement n’a pas été confirmé.</div>}<dl><div><dt>Client</dt><dd>{data.client?.company || data.client?.name}</dd></div><div><dt>Document</dt><dd>{doc.number}</dd></div><div><dt>Objet</dt><dd>{doc.title}</dd></div><div><dt>Montant total</dt><dd>{doc.totalXof.toLocaleString("fr-FR")} FCFA</dd></div></dl><div className="amount"><small>{doc.depositPercent ? `ACOMPTE DE ${doc.depositPercent}%` : "MONTANT À RÉGLER"}</small><strong>{amount.toLocaleString("fr-FR")} FCFA</strong></div><button onClick={pay} disabled={loading || doc.status === "paid"}>{doc.status === "paid" ? "Déjà réglé" : loading ? "Redirection…" : "Payer maintenant"}</button>{error && <p className="error">{error}</p>}<p className="methods">Wave · Orange Money · Free Money · Carte bancaire</p></section></main>;
}
