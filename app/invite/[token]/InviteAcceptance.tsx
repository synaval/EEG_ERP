"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Invitation = {
  companyName: string;
  roleName: string;
  email: string;
  status: string;
  expiresAt: string;
};

export default function InviteAcceptance({ token }: { token: string }) {
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [error, setError] = useState("");
  const [expired, setExpired] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void fetch(`/api/erp/invitations/${token}`)
      .then(async (response) => ({ ok: response.ok, body: await response.json() }))
      .then(({ ok, body }) => {
        if (!ok) setError(body.error || "Invitation inaccessible");
        else {
          setInvitation(body.invitation);
          setExpired(body.expired);
        }
      });
  }, [token]);
  async function accept() {
    setBusy(true);
    const response = await fetch(`/api/erp/invitations/${token}`, { method: "POST" });
    const body = await response.json();
    if (response.ok) window.location.href = body.redirectTo || "/erp";
    else {
      setError(body.error || "Acceptation impossible");
      setBusy(false);
    }
  }
  return (
    <main className="invite-page">
      <section>
        <img src="/assets/exploit-logo-transparent.png" alt="Exploit Engineering" />
        <small>ACCÈS SÉCURISÉ EEG BUSINESS SUITE</small>
        <h1>Invitation à la plateforme</h1>
        {error ? <div className="invite-error">{error}</div> : invitation ? (
          <>
            <p>Vous avez été invité à rejoindre <b>{invitation.companyName}</b>.</p>
            <dl>
              <div><dt>Compte</dt><dd>{invitation.email}</dd></div>
              <div><dt>Rôle</dt><dd>{invitation.roleName}</dd></div>
              <div><dt>Validité</dt><dd>{new Date(invitation.expiresAt).toLocaleDateString("fr-FR")}</dd></div>
            </dl>
            <button disabled={busy || expired || invitation.status !== "pending"} onClick={accept}>
              {expired ? "Invitation expirée" : invitation.status !== "pending" ? "Invitation déjà traitée" : busy ? "Activation…" : "Accepter et accéder à la plateforme"}
            </button>
          </>
        ) : <p>Vérification de l’invitation…</p>}
        <Link href="/">Retour au site Exploit Engineering</Link>
      </section>
    </main>
  );
}
