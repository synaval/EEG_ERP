"use client";

import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import "../../crm/design-system.css";
import "./pay.css";

type PaymentPageData = { document: { number:string; kind:string; title:string; totalXof:number; depositPercent:number; status:string; dueDate:string }; client?: { name:string; company:string } };
type Method = { id:string; name:string; description:string; ready:boolean; gateway?:string };

export default function PayPage() {
  const params = useParams<{ token: string }>();
  const search = useSearchParams();
  const [data, setData] = useState<PaymentPageData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [methods, setMethods] = useState<Method[]>([]);
  useEffect(() => { fetch(`/api/payments/document?token=${params.token}`).then(r => r.json()).then(setData).catch(() => setError("Document indisponible")); }, [params.token]);
  useEffect(() => { fetch("/api/payments/methods").then(r => r.json()).then(body => setMethods(body.methods || [])).catch(() => setMethods([])); }, []);
  async function pay(provider:string) { setLoading(true); setError(""); const endpoint=provider==="wave"?"/api/payments/wave":"/api/payments/flutterwave"; const r = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: params.token }) }); const body = await r.json(); if (body.link) window.location.assign(body.link); else { setError(body.error || "Paiement indisponible"); setLoading(false); } }
  const status = search.get("status");
  if (!data) return <main className="pay-shell"><div className="pay-card">{error || "Chargement…"}</div></main>;
  const doc = data.document; const amount = doc.depositPercent ? Math.round(doc.totalXof * doc.depositPercent / 100) : doc.totalXof;
  return <main className="pay-shell"><section className="pay-card"><img src="/assets/exploit-logo-transparent.png" alt="Exploit Engineering" /><span className="secure">PAIEMENT SÉCURISÉ</span><h1>{doc.kind === "quote" ? "Régler votre acompte" : "Régler votre facture"}</h1>{status === "success" && <div className="notice success">Paiement confirmé. Merci.</div>}{status === "pending" && <div className="notice">Paiement en cours de vérification.</div>}{status === "failed" && <div className="notice failed">Le paiement n’a pas été confirmé.</div>}<dl><div><dt>Client</dt><dd>{data.client?.company || data.client?.name}</dd></div><div><dt>Document</dt><dd>{doc.number}</dd></div><div><dt>Objet</dt><dd>{doc.title}</dd></div><div><dt>Montant total</dt><dd>{doc.totalXof.toLocaleString("fr-FR")} FCFA</dd></div></dl><div className="amount"><small>{doc.depositPercent ? `ACOMPTE DE ${doc.depositPercent}%` : "MONTANT À RÉGLER"}</small><strong>{amount.toLocaleString("fr-FR")} FCFA</strong></div><div className="payment-methods">{methods.map(method=><button key={method.id} onClick={()=>pay(method.gateway||method.id)} disabled={loading||doc.status==="paid"||!method.ready}><b>{method.name}</b><small>{method.ready?method.description:"Activation marchand requise"}</small></button>)}</div>{!methods.length&&<button onClick={()=>pay("flutterwave")} disabled={loading||doc.status==="paid"}>{loading?"Redirection…":"Payer maintenant"}</button>}{error && <p className="error">{error}</p>}<p className="methods">Les paiements ne sont confirmés qu’après vérification serveur.</p></section></main>;
}
