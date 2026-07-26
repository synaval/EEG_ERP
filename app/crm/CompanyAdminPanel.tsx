"use client";

import { FormEvent, ReactNode, useCallback, useEffect, useMemo, useState } from "react";

type Row = Record<string, string | number | boolean | null | string[]> & { id: number };
type AdminData = {
  company: Row;
  sites: Row[];
  departments: Row[];
  processes: Row[];
  processLinks: Row[];
  roles: Row[];
  memberships: Row[];
  invitations: Row[];
  agentCodes: Row[];
  auditEvents: Row[];
  permissionCatalog: Array<{ key: string; label: string; group: string }>;
  access: { isSuperAdmin: boolean; permissions: string[] };
};
type Attachment = Row & { filename: string; url: string; contentType: string; size: number };

const tabs = [
  ["overview", "Vue d’ensemble"],
  ["identity", "Identité"],
  ["organization", "Sites & organisation"],
  ["processes", "Processus"],
  ["access", "Utilisateurs & rôles"],
  ["documents", "Documents & audit"],
] as const;

const stringValue = (value: unknown) => String(value ?? "");
type SubmitHandler = (action: string, success: string) => (event: FormEvent<HTMLFormElement>) => Promise<void>;

export default function CompanyAdminPanel({
  companyId,
  overview,
  refresh,
}: {
  companyId: number;
  overview: ReactNode;
  refresh: () => Promise<void>;
}) {
  const [active, setActive] = useState("overview");
  const [data, setData] = useState<AdminData | null>(null);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [invitationUrl, setInvitationUrl] = useState("");
  const [logoVersion, setLogoVersion] = useState(0);
  const load = useCallback(async () => {
    const response = await fetch(`/api/erp/company-admin?companyId=${companyId}`);
    const body = await response.json();
    if (response.ok) setData(body);
    else setError(body.error || "Chargement de l’administration impossible");
  }, [companyId]);
  const loadFiles = useCallback(async () => {
    const response = await fetch(`/api/erp/files?entityType=company&entityId=${companyId}`);
    const body = await response.json();
    if (response.ok) setAttachments(body.attachments || []);
  }, [companyId]);
  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);
  useEffect(() => {
    const timer = setTimeout(() => {
      if (active === "documents") void loadFiles();
    }, 0);
    return () => clearTimeout(timer);
  }, [active, loadFiles]);
  const permissions = new Set(data?.access.permissions || []);
  const can = (permission: string) => data?.access.isSuperAdmin || permissions.has(permission);
  async function mutate(payload: Record<string, unknown>, success: string) {
    setBusy(true);
    setError("");
    setNotice("");
    const response = await fetch("/api/erp/company-admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, companyId }),
    });
    const body = await response.json();
    setBusy(false);
    if (!response.ok) {
      setError(body.error || "Enregistrement impossible");
      return false;
    }
    setNotice(success);
    if (body.invitationUrl) setInvitationUrl(`${window.location.origin}${body.invitationUrl}`);
    await load();
    await refresh();
    return true;
  }
  const submit = (action: string, success: string) => async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget).entries());
    if (await mutate({ action, ...values }, success)) event.currentTarget.reset();
  };
  async function uploadLogo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const form = new FormData(event.currentTarget);
    form.set("companyId", String(companyId));
    const response = await fetch("/api/erp/company-admin/logo", { method: "POST", body: form });
    const body = await response.json();
    setBusy(false);
    if (!response.ok) setError(body.error || "Import du logo impossible");
    else {
      setNotice("Logo mis à jour. Il sera utilisé sur les espaces et documents de l’entreprise.");
      setLogoVersion((value) => value + 1);
      await load();
      await refresh();
    }
  }
  async function uploadDocument(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const form = new FormData(event.currentTarget);
    form.set("entityType", "company");
    form.set("entityId", String(companyId));
    const response = await fetch("/api/erp/files", { method: "POST", body: form });
    const body = await response.json();
    setBusy(false);
    if (!response.ok) setError(body.error || "Dépôt impossible");
    else {
      setNotice("Document ajouté au dossier entreprise.");
      event.currentTarget.reset();
      await loadFiles();
    }
  }
  if (!data) return <div className="company-admin-loading">Chargement du dossier d’administration…</div>;
  const c = data.company;
  return (
    <div className="company-admin">
      <nav className="company-tabs" aria-label="Navigation du dossier entreprise">
        {tabs.map(([id, label]) => (
          <button key={id} className={active === id ? "active" : ""} onClick={() => setActive(id)}>{label}</button>
        ))}
      </nav>
      {notice && <div className="company-notice">✓ {notice}</div>}
      {error && <div className="company-admin-error">{error}</div>}
      {active === "overview" && overview}
      {active === "identity" && (
        <div className="company-admin-grid identity-grid">
          <article className="company-admin-card company-logo-card">
            <div className="card-title"><div><small>MARQUE CLIENT</small><h3>Logo de l’entreprise</h3></div><span>PNG · JPEG · WebP</span></div>
            <div className="company-logo-preview">
              {c.logoObjectKey ? <img src={`/api/erp/company-admin/logo?companyId=${companyId}&v=${logoVersion}`} alt={`Logo ${c.name}`} /> : <div><b>{stringValue(c.tradeName || c.name).slice(0, 2).toUpperCase()}</b><span>Logo à importer</span></div>}
            </div>
            {can("company.identity.write") && <form onSubmit={uploadLogo} className="compact-upload"><input type="file" name="file" accept="image/png,image/jpeg,image/webp" required /><button disabled={busy}>Mettre à jour le logo</button></form>}
            <p>Fond transparent recommandé pour un rendu cohérent sur les devis, rapports, badges et portails.</p>
          </article>
          <article className="company-admin-card identity-form-card">
            <div className="card-title"><div><small>IDENTITÉ LÉGALE & CONTACT</small><h3>Fiche entreprise complète</h3></div><span>{can("company.identity.write") ? "Modifiable" : "Lecture seule"}</span></div>
            <form onSubmit={submit("updateIdentity", "Informations d’identité enregistrées.")} className="company-form">
              <Field name="name" label="Raison sociale *" value={c.name} required />
              <Field name="tradeName" label="Nom commercial" value={c.tradeName} />
              <Field name="legalForm" label="Forme juridique" value={c.legalForm} />
              <Field name="registrationNumber" label="RCCM / registre" value={c.registrationNumber} />
              <Field name="taxId" label="NINEA / identifiant fiscal" value={c.taxId} />
              <Field name="vatNumber" label="N° TVA" value={c.vatNumber} />
              <Field name="industry" label="Secteur d’activité" value={c.industry} />
              <Field name="category" label="Catégorie" value={c.category} />
              <Field name="email" label="E-mail général" value={c.email} type="email" />
              <Field name="phone" label="Téléphone fixe" value={c.phone} />
              <Field name="mobile" label="Téléphone mobile" value={c.mobile} />
              <Field name="website" label="Site web" value={c.website} />
              <Field name="address" label="Adresse" value={c.address} wide />
              <Field name="addressComplement" label="Complément d’adresse" value={c.addressComplement} wide />
              <Field name="postalCode" label="Code postal" value={c.postalCode} />
              <Field name="city" label="Ville" value={c.city} />
              <Field name="region" label="Région" value={c.region} />
              <Field name="country" label="Pays" value={c.country} />
              <Field name="billingAddress" label="Adresse de facturation" value={c.billingAddress} wide textarea />
              <Field name="bankName" label="Banque" value={c.bankName} />
              <Field name="bankAccount" label="RIB / compte" value={c.bankAccount} />
              <Field name="iban" label="IBAN" value={c.iban} />
              <Field name="bicSwift" label="BIC / SWIFT" value={c.bicSwift} />
              <Field name="capitalXof" label="Capital (FCFA)" value={c.capitalXof} type="number" />
              <Field name="employeeCount" label="Effectif" value={c.employeeCount} type="number" />
              <Field name="managementSystemType" label="Système de management" value={c.managementSystemType} wide />
              <Field name="certificationScope" label="Certifications et périmètre" value={c.certificationScope} wide textarea />
              <Field name="notes" label="Notes internes" value={c.notes} wide textarea />
              {can("company.identity.write") && <button className="company-primary" disabled={busy}>Enregistrer l’identité</button>}
            </form>
          </article>
        </div>
      )}
      {active === "organization" && <OrganizationTab data={data} canWrite={can("company.organization.write")} busy={busy} submit={submit} />}
      {active === "processes" && <ProcessesTab data={data} canWrite={can("company.processes.write")} busy={busy} submit={submit} />}
      {active === "access" && <AccessTab data={data} canManage={can("company.users.manage")} busy={busy} submit={submit} mutate={mutate} invitationUrl={invitationUrl} />}
      {active === "documents" && (
        <div className="company-admin-grid">
          <article className="company-admin-card">
            <div className="card-title"><div><small>DOSSIER DOCUMENTAIRE</small><h3>Documents de l’entreprise</h3></div><span>{attachments.length} fichier(s)</span></div>
            {can("documents.write") && <form onSubmit={uploadDocument} className="compact-upload"><input name="file" type="file" required /><button disabled={busy}>Déposer un document</button></form>}
            <div className="admin-list">
              {attachments.length ? attachments.map((file) => <a key={file.id} href={file.url} target="_blank"><div><b>{file.filename}</b><small>{file.contentType} · {Math.ceil(Number(file.size) / 1024)} Ko</small></div><span>Ouvrir ↗</span></a>) : <Empty text="Aucun document classé dans ce dossier." />}
            </div>
          </article>
          <article className="company-admin-card">
            <div className="card-title"><div><small>TRAÇABILITÉ</small><h3>Journal d’audit</h3></div><span>{data.auditEvents.length} événement(s)</span></div>
            <div className="audit-list">
              {data.auditEvents.length ? data.auditEvents.map((event) => <div key={event.id}><b>{stringValue(event.action).replaceAll("_", " ")}</b><span>{event.actor}</span><small>{stringValue(event.createdAt).replace("T", " ")}</small></div>) : <Empty text="Aucun événement accessible." />}
            </div>
          </article>
        </div>
      )}
    </div>
  );
}

function Field({ name, label, value, type = "text", required = false, wide = false, textarea = false }: { name: string; label: string; value: unknown; type?: string; required?: boolean; wide?: boolean; textarea?: boolean }) {
  return <label className={wide ? "wide" : ""}><span>{label}</span>{textarea ? <textarea name={name} defaultValue={stringValue(value)} rows={3} /> : <input name={name} type={type} defaultValue={stringValue(value)} required={required} />}</label>;
}

function OrganizationTab({ data, canWrite, busy, submit }: { data: AdminData; canWrite: boolean; busy: boolean; submit: SubmitHandler }) {
  const [editingSite, setEditingSite] = useState<Row | null>(null);
  const [editingDepartment, setEditingDepartment] = useState<Row | null>(null);
  return <div className="company-admin-grid">
    <article className="company-admin-card">
      <div className="card-title"><div><small>IMPLANTATIONS</small><h3>Sites de l’entreprise</h3></div><span>{data.sites.length} site(s)</span></div>
      <div className="admin-list">{data.sites.length ? data.sites.map((site) => <div key={site.id}><div><b>{site.name}</b><small>{[site.siteCode, site.siteType, site.city, site.country].filter(Boolean).join(" · ")}</small></div><div className="admin-item-actions"><span className={`admin-state ${site.status}`}>{site.status}</span>{canWrite && <button type="button" onClick={() => setEditingSite(site)}>Modifier</button>}</div></div>) : <Empty text="Aucun site enregistré." />}</div>
      {canWrite && <SiteForm key={editingSite?.id ?? "new-site"} row={editingSite} busy={busy} submit={submit} cancel={() => setEditingSite(null)} />}
    </article>
    <article className="company-admin-card">
      <div className="card-title"><div><small>ORGANIGRAMME</small><h3>Services, départements & unités</h3></div><span>{data.departments.length} unité(s)</span></div>
      <div className="admin-list">{data.departments.length ? data.departments.map((department) => <div key={department.id}><div><b>{department.code} · {department.name}</b><small>{[department.departmentType, department.managerName, data.sites.find((site) => site.id === department.siteId)?.name].filter(Boolean).join(" · ")}</small></div><div className="admin-item-actions"><span className={`admin-state ${department.status}`}>{department.status}</span>{canWrite && <button type="button" onClick={() => setEditingDepartment(department)}>Modifier</button>}</div></div>) : <Empty text="Aucun service ou département paramétré." />}</div>
      {canWrite && <DepartmentForm key={editingDepartment?.id ?? "new-department"} row={editingDepartment} data={data} busy={busy} submit={submit} cancel={() => setEditingDepartment(null)} />}
    </article>
  </div>;
}

function SiteForm({ row, busy, submit, cancel }: { row: Row | null; busy: boolean; submit: SubmitHandler; cancel: () => void }) {
  return <form onSubmit={submit("upsertSite", row ? "Site mis à jour." : "Site enregistré.")} className={`mini-form ${row ? "editing-form" : ""}`}>
    <h4>{row ? `Modifier le site « ${row.name} »` : "Ajouter un site"}</h4>{row && <input type="hidden" name="id" value={row.id} />}
    <input name="name" defaultValue={stringValue(row?.name)} placeholder="Nom du site *" required /><input name="siteCode" defaultValue={stringValue(row?.siteCode)} placeholder="Code site" />
    <select name="siteType" defaultValue={stringValue(row?.siteType || "operational")}><option value="operational">Site opérationnel</option><option value="head_office">Siège</option><option value="warehouse">Dépôt</option><option value="project">Chantier</option></select>
    <select name="status" defaultValue={stringValue(row?.status || "active")}><option value="active">Actif</option><option value="inactive">Inactif</option></select>
    <input name="managerName" defaultValue={stringValue(row?.managerName)} placeholder="Responsable" /><input name="email" type="email" defaultValue={stringValue(row?.email)} placeholder="E-mail" /><input name="phone" defaultValue={stringValue(row?.phone)} placeholder="Téléphone" /><input name="address" defaultValue={stringValue(row?.address)} placeholder="Adresse" /><input name="city" defaultValue={stringValue(row?.city)} placeholder="Ville" /><input name="country" defaultValue={stringValue(row?.country || "Sénégal")} placeholder="Pays" /><input name="latitude" defaultValue={stringValue(row?.latitude)} placeholder="Latitude" /><input name="longitude" defaultValue={stringValue(row?.longitude)} placeholder="Longitude" /><input name="timezone" defaultValue={stringValue(row?.timezone || "Africa/Dakar")} placeholder="Fuseau horaire" /><textarea name="notes" defaultValue={stringValue(row?.notes)} placeholder="Notes sur le site" />
    <div className="form-actions">{row && <button type="button" className="secondary-action" onClick={cancel}>Annuler</button>}<button disabled={busy}>{row ? "Enregistrer les modifications" : "Ajouter le site"}</button></div>
  </form>;
}

function DepartmentForm({ row, data, busy, submit, cancel }: { row: Row | null; data: AdminData; busy: boolean; submit: SubmitHandler; cancel: () => void }) {
  return <form onSubmit={submit("upsertDepartment", row ? "Unité mise à jour." : "Unité organisationnelle enregistrée.")} className={`mini-form ${row ? "editing-form" : ""}`}>
    <h4>{row ? `Modifier l’unité « ${row.name} »` : "Ajouter une unité"}</h4>{row && <input type="hidden" name="id" value={row.id} />}
    <input name="code" defaultValue={stringValue(row?.code)} placeholder="Code *" required /><input name="name" defaultValue={stringValue(row?.name)} placeholder="Nom *" required />
    <select name="departmentType" defaultValue={stringValue(row?.departmentType || "department")}><option value="department">Département</option><option value="service">Service</option><option value="process">Processus</option><option value="business_unit">Business unit</option></select><select name="status" defaultValue={stringValue(row?.status || "active")}><option value="active">Active</option><option value="inactive">Inactive</option></select>
    <select name="siteId" defaultValue={stringValue(row?.siteId)}><option value="">Tous les sites</option>{data.sites.map((site) => <option key={site.id} value={site.id}>{site.name}</option>)}</select><select name="parentId" defaultValue={stringValue(row?.parentId)}><option value="">Sans parent</option>{data.departments.filter((item) => item.id !== row?.id).map((item) => <option key={item.id} value={item.id}>{item.code} · {item.name}</option>)}</select>
    <input name="managerName" defaultValue={stringValue(row?.managerName)} placeholder="Responsable" /><input name="managerEmail" type="email" defaultValue={stringValue(row?.managerEmail)} placeholder="E-mail responsable" /><textarea name="description" defaultValue={stringValue(row?.description)} placeholder="Mission de l’unité" />
    <div className="form-actions">{row && <button type="button" className="secondary-action" onClick={cancel}>Annuler</button>}<button disabled={busy}>{row ? "Enregistrer les modifications" : "Ajouter l’unité"}</button></div>
  </form>;
}

function ProcessesTab({ data, canWrite, busy, submit }: { data: AdminData; canWrite: boolean; busy: boolean; submit: SubmitHandler }) {
  const [editingProcess, setEditingProcess] = useState<Row | null>(null);
  const [editingLink, setEditingLink] = useState<Row | null>(null);
  const groups = ["management", "core", "support"];
  return <div className="process-layout">
    <div className="process-map">{groups.map((group) => <section key={group}><h3>{group === "management" ? "Pilotage" : group === "core" ? "Réalisation" : "Support"}</h3><div>{data.processes.filter((process) => process.processType === group).map((process) => <article key={process.id}><small>{process.code} · v{process.version}</small><b>{process.name}</b><span>{process.ownerName || "Pilote à définir"}</span><p>{process.purpose || "Finalité à documenter"}</p>{canWrite && <button type="button" className="process-edit" onClick={() => setEditingProcess(process)}>Modifier</button>}</article>)}{!data.processes.some((process) => process.processType === group) && <Empty text="Aucun processus" />}</div></section>)}</div>
    {canWrite && <div className="company-admin-grid">
      <article className="company-admin-card"><div className="card-title"><div><small>CARTOGRAPHIE</small><h3>{editingProcess ? "Modifier un processus" : "Nouveau processus"}</h3></div></div><ProcessForm key={editingProcess?.id ?? "new-process"} row={editingProcess} data={data} busy={busy} submit={submit} cancel={() => setEditingProcess(null)} /></article>
      <article className="company-admin-card"><div className="card-title"><div><small>INTERACTIONS</small><h3>{editingLink ? "Modifier l’interaction" : "Lier deux processus"}</h3></div><span>{data.processLinks.length} lien(s)</span></div><ProcessLinkForm key={editingLink?.id ?? "new-link"} row={editingLink} data={data} busy={busy} submit={submit} cancel={() => setEditingLink(null)} /><div className="admin-list">{data.processLinks.map((link) => <div key={link.id}><div><b>{data.processes.find((row) => row.id === link.fromProcessId)?.code} → {data.processes.find((row) => row.id === link.toProcessId)?.code}</b><small>{link.label || link.relationship}</small></div><div className="admin-item-actions"><button type="button" onClick={() => setEditingLink(link)}>Modifier</button></div></div>)}</div></article>
    </div>}
  </div>;
}

function ProcessForm({ row, data, busy, submit, cancel }: { row: Row | null; data: AdminData; busy: boolean; submit: SubmitHandler; cancel: () => void }) {
  return <form onSubmit={submit("upsertProcess", row ? "Processus mis à jour." : "Processus ajouté à la cartographie.")} className={`mini-form ${row ? "editing-form" : ""}`}>
    {row && <input type="hidden" name="id" value={row.id} />}<input name="code" defaultValue={stringValue(row?.code)} placeholder="Code *" required /><input name="name" defaultValue={stringValue(row?.name)} placeholder="Nom du processus *" required />
    <select name="processType" defaultValue={stringValue(row?.processType || "core")}><option value="management">Pilotage</option><option value="core">Réalisation</option><option value="support">Support</option></select><select name="status" defaultValue={stringValue(row?.status || "active")}><option value="active">Actif</option><option value="inactive">Inactif</option></select>
    <select name="departmentId" defaultValue={stringValue(row?.departmentId)}><option value="">Aucune unité liée</option>{data.departments.map((item) => <option key={item.id} value={item.id}>{item.code} · {item.name}</option>)}</select><input name="ownerName" defaultValue={stringValue(row?.ownerName)} placeholder="Pilote" /><input name="version" defaultValue={stringValue(row?.version || "1.0")} placeholder="Version" /><input name="reviewDate" type="date" defaultValue={stringValue(row?.reviewDate)} />
    <textarea name="purpose" defaultValue={stringValue(row?.purpose)} placeholder="Finalité" /><textarea name="inputs" defaultValue={stringValue(row?.inputs)} placeholder="Éléments d’entrée" /><textarea name="outputs" defaultValue={stringValue(row?.outputs)} placeholder="Éléments de sortie" /><textarea name="kpis" defaultValue={stringValue(row?.kpis)} placeholder="Indicateurs / KPI" /><textarea name="risks" defaultValue={stringValue(row?.risks)} placeholder="Risques et opportunités" /><textarea name="interactions" defaultValue={stringValue(row?.interactions)} placeholder="Interactions complémentaires" />
    <div className="form-actions">{row && <button type="button" className="secondary-action" onClick={cancel}>Annuler</button>}<button disabled={busy}>{row ? "Enregistrer les modifications" : "Créer le processus"}</button></div>
  </form>;
}

function ProcessLinkForm({ row, data, busy, submit, cancel }: { row: Row | null; data: AdminData; busy: boolean; submit: SubmitHandler; cancel: () => void }) {
  return <form onSubmit={submit("linkProcess", row ? "Interaction mise à jour." : "Interaction de processus enregistrée.")} className={`mini-form ${row ? "editing-form" : ""}`}>
    {row && <input type="hidden" name="id" value={row.id} />}<select name="fromProcessId" defaultValue={stringValue(row?.fromProcessId)} required><option value="">Processus source *</option>{data.processes.map((item) => <option key={item.id} value={item.id}>{item.code} · {item.name}</option>)}</select><select name="toProcessId" defaultValue={stringValue(row?.toProcessId)} required><option value="">Processus destinataire *</option>{data.processes.map((item) => <option key={item.id} value={item.id}>{item.code} · {item.name}</option>)}</select><select name="relationship" defaultValue={stringValue(row?.relationship || "feeds")}><option value="feeds">Alimente</option><option value="controls">Contrôle</option><option value="supports">Supporte</option></select><input name="label" defaultValue={stringValue(row?.label)} placeholder="Flux / livrable échangé" />
    <div className="form-actions">{row && <button type="button" className="secondary-action" onClick={cancel}>Annuler</button>}<button disabled={busy}>{row ? "Enregistrer les modifications" : "Créer l’interaction"}</button></div>
  </form>;
}

function AccessTab({ data, canManage, busy, submit, mutate, invitationUrl }: { data: AdminData; canManage: boolean; busy: boolean; submit: SubmitHandler; mutate: (payload: Record<string, unknown>, success: string) => Promise<boolean>; invitationUrl: string }) {
  const [selected, setSelected] = useState<string[]>([]);
  const groups = useMemo(() => [...new Set(data.permissionCatalog.map((item) => item.group))], [data.permissionCatalog]);
  const roleLabel: Record<string, string> = { technician: "Technicien", workshop_manager: "Chef d’atelier", maintenance_manager: "Responsable maintenance", auditor: "Auditeur" };
  return <div className="access-layout">
    <article className="company-admin-card"><div className="card-title"><div><small>UTILISATEURS HABILITÉS</small><h3>Membres de l’entreprise</h3></div><span>{data.memberships.length} compte(s)</span></div><div className="member-list">{data.memberships.length ? data.memberships.map((member) => <div key={member.id}><div className="member-avatar">{stringValue(member.displayName || member.email).slice(0, 2).toUpperCase()}</div><div><b>{member.displayName || member.email}</b><small>{member.email} · {member.jobTitle || "Fonction non renseignée"}</small></div><select disabled={!canManage || busy} value={stringValue(member.roleId)} onChange={(event) => void mutate({ action: "updateMembership", id: member.id, roleId: Number(event.target.value), status: member.status, siteId: member.siteId, departmentId: member.departmentId }, "Rôle utilisateur mis à jour.")}>{data.roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}</select><select disabled={!canManage || busy} value={stringValue(member.status)} onChange={(event) => void mutate({ action: "updateMembership", id: member.id, roleId: member.roleId, status: event.target.value, siteId: member.siteId, departmentId: member.departmentId }, "Statut utilisateur mis à jour.")}><option value="invited">Invité</option><option value="active">Actif</option><option value="suspended">Suspendu</option><option value="revoked">Révoqué</option></select></div>) : <Empty text="Aucun utilisateur rattaché." />}</div>
      {canManage && <form onSubmit={submit("inviteUser", "Invitation créée. Partagez le lien sécurisé affiché ci-dessous.")} className="mini-form invite-form"><h4>Inviter un utilisateur</h4><input name="displayName" placeholder="Nom complet" /><input name="email" type="email" placeholder="E-mail ChatGPT *" required /><input name="jobTitle" placeholder="Fonction" /><select name="roleId" required><option value="">Rôle *</option>{data.roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}</select><select name="siteId"><option value="">Tous les sites autorisés</option>{data.sites.map((site) => <option key={site.id} value={site.id}>{site.name}</option>)}</select><select name="departmentId"><option value="">Tous les départements autorisés</option>{data.departments.map((row) => <option key={row.id} value={row.id}>{row.code} · {row.name}</option>)}</select><button disabled={busy}>Créer l’invitation</button></form>}
      {invitationUrl && <div className="invitation-link"><b>Lien valable 7 jours</b><code>{invitationUrl}</code><button onClick={() => void navigator.clipboard.writeText(invitationUrl)}>Copier le lien</button><a href={`mailto:?subject=${encodeURIComponent("Invitation EEG Business Suite")}&body=${encodeURIComponent(`Vous êtes invité à rejoindre la plateforme Exploit Engineering : ${invitationUrl}`)}`}>Envoyer par e-mail</a></div>}
    </article>
    <article className="company-admin-card agent-code-card">
      <div className="card-title"><div><small>ACCÈS RAPPORTS PAR QR</small><h3>Codes agents terrain</h3></div><span>{data.agentCodes.filter((code) => code.active).length} actif(s)</span></div>
      <p className="agent-code-help">Ces codes ouvrent le rapport complet depuis un QR. Ils sont hachés et ne sont jamais réaffichés après création.</p>
      <div className="agent-code-list">{data.agentCodes.length ? data.agentCodes.map((code) => <div key={code.id}><span className={`agent-code-state ${code.active ? "active" : "inactive"}`}>{code.active ? "ACTIF" : "SUSPENDU"}</span><div><b>{code.label}</b><small>{roleLabel[stringValue(code.agentRole)] || code.agentRole} · {code.expiresAt ? `expire le ${new Date(stringValue(code.expiresAt)).toLocaleDateString("fr-FR")}` : "sans expiration"}{code.lastUsedAt ? ` · utilisé le ${new Date(stringValue(code.lastUsedAt)).toLocaleDateString("fr-FR")}` : ""}</small></div>{canManage && <button disabled={busy} onClick={() => void mutate({ action: "setAgentCodeStatus", id: code.id, active: !code.active }, code.active ? "Code agent suspendu." : "Code agent réactivé.")}>{code.active ? "Suspendre" : "Réactiver"}</button>}</div>) : <Empty text="Aucun code agent créé." />}</div>
      {canManage && <form onSubmit={submit("createAgentCode", "Code agent créé. Communiquez-le par un canal sécurisé.")} className="mini-form agent-code-form"><h4>Créer un code agent</h4><input name="label" placeholder="Nom ou équipe *" required /><select name="agentRole"><option value="technician">Technicien</option><option value="workshop_manager">Chef d’atelier</option><option value="maintenance_manager">Responsable maintenance</option><option value="auditor">Auditeur</option></select><input name="agentCode" type="password" minLength={6} maxLength={32} pattern="[A-Za-z0-9-]{6,32}" placeholder="Code secret *" required /><input name="expiresAt" type="date" aria-label="Date d’expiration" /><button disabled={busy}>Créer le code</button></form>}
    </article>
    <article className="company-admin-card"><div className="card-title"><div><small>RBAC · MOINDRE PRIVILÈGE</small><h3>Rôles et permissions</h3></div><span>{data.roles.length} rôle(s)</span></div><div className="role-cards">{data.roles.map((role) => <div key={role.id}><b>{role.name}</b><small>{role.description}</small><span>{Array.isArray(role.permissions) ? role.permissions.length : 0} permission(s){role.isSystem ? " · rôle EEG" : ""}</span></div>)}</div>
      {canManage && <form onSubmit={async (event) => { event.preventDefault(); const values = Object.fromEntries(new FormData(event.currentTarget).entries()); if (await mutate({ action: "upsertRole", ...values, permissions: selected }, "Rôle personnalisé créé.")) { event.currentTarget.reset(); setSelected([]); } }} className="role-builder"><h4>Créer un rôle personnalisé</h4><div className="mini-form"><input name="code" placeholder="Code du rôle *" required /><input name="name" placeholder="Nom du rôle *" required /><input name="description" placeholder="Description" /></div>{groups.map((group) => <fieldset key={group}><legend>{group}</legend>{data.permissionCatalog.filter((item) => item.group === group).map((item) => <label key={item.key}><input type="checkbox" checked={selected.includes(item.key)} onChange={(event) => setSelected((current) => event.target.checked ? [...current, item.key] : current.filter((key) => key !== item.key))} /><span><b>{item.label}</b><small>{item.key}</small></span></label>)}</fieldset>)}<button className="company-primary" disabled={busy}>Créer le rôle</button></form>}
    </article>
  </div>;
}

function Empty({ text }: { text: string }) { return <p className="admin-empty">{text}</p>; }
