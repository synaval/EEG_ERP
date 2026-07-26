import { and, desc, eq } from "drizzle-orm";
import { getDb } from "../../../../db";
import {
  auditEvents,
  clientSites,
  companies,
  companyAgentCodes,
  companyDepartments,
  companyInvitations,
  companyMemberships,
  companyRoles,
  managementProcesses,
  processLinks,
  rolePermissions,
} from "../../../../db/schema";
import {
  COMPANY_PERMISSIONS,
  DEFAULT_COMPANY_ROLES,
} from "../../../../lib/company-permissions";
import {
  hashAgentCode,
  normalizeAgentCode,
} from "../../../../lib/agent-codes";
import {
  canAccessCompany,
  getErpSession,
  type ErpSession,
} from "../../../crm/auth";

const clean = (value: unknown, max = 500) =>
  String(value ?? "").trim().slice(0, max);
const integer = (value: unknown) => Math.max(0, Math.round(Number(value) || 0));
const error = (message: string, status = 400) =>
  Response.json({ error: message }, { status });

async function ensureDefaultRoles(companyId: number) {
  const db = getDb();
  for (const definition of DEFAULT_COMPANY_ROLES) {
    await db
      .insert(companyRoles)
      .values({
        companyId,
        code: definition.code,
        name: definition.name,
        description: definition.description,
        isSystem: true,
      })
      .onConflictDoNothing();
    const [role] = await db
      .select()
      .from(companyRoles)
      .where(
        and(
          eq(companyRoles.companyId, companyId),
          eq(companyRoles.code, definition.code),
        ),
      )
      .limit(1);
    if (role) {
      await db
        .insert(rolePermissions)
        .values(
          definition.permissions.map((permissionKey) => ({
            roleId: role.id,
            permissionKey,
            allowed: true,
          })),
        )
        .onConflictDoNothing();
    }
  }
}

async function authorize(
  companyId: number,
  permission: string,
): Promise<ErpSession | Response> {
  const session = await getErpSession();
  if (!session) return error("Accès refusé", 403);
  if (!canAccessCompany(session, companyId, permission))
    return error("Vous ne disposez pas de cette habilitation", 403);
  return session;
}

async function audit(
  companyId: number,
  action: string,
  session: ErpSession,
  metadata: Record<string, unknown> = {},
) {
  await getDb().insert(auditEvents).values({
    entityType: "company",
    entityId: companyId,
    action,
    actor: session.user.email.toLowerCase(),
    metadataJson: JSON.stringify(metadata),
  });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const companyId = Number(url.searchParams.get("companyId"));
  if (!companyId) return error("Entreprise invalide");
  const session = await authorize(companyId, "company.identity.read");
  if (session instanceof Response) return session;
  await ensureDefaultRoles(companyId);
  const db = getDb();
  const [company] = await db
    .select()
    .from(companies)
    .where(eq(companies.id, companyId))
    .limit(1);
  if (!company) return error("Entreprise introuvable", 404);
  const canReadUsers = canAccessCompany(
    session,
    companyId,
    "company.users.read",
  );
  const canReadAudit = canAccessCompany(session, companyId, "admin.audit.read");
  const [sites, departments, processes, links, roles, permissions, memberships, invitations, agentCodes, auditRows] =
    await Promise.all([
      db.select().from(clientSites).where(eq(clientSites.companyId, companyId)).orderBy(clientSites.name),
      db.select().from(companyDepartments).where(eq(companyDepartments.companyId, companyId)).orderBy(companyDepartments.name),
      db.select().from(managementProcesses).where(eq(managementProcesses.companyId, companyId)).orderBy(managementProcesses.code),
      db.select().from(processLinks).where(eq(processLinks.companyId, companyId)).orderBy(desc(processLinks.id)),
      canReadUsers ? db.select().from(companyRoles).where(eq(companyRoles.companyId, companyId)).orderBy(companyRoles.name) : Promise.resolve([]),
      canReadUsers ? db.select().from(rolePermissions) : Promise.resolve([]),
      canReadUsers ? db.select().from(companyMemberships).where(eq(companyMemberships.companyId, companyId)).orderBy(companyMemberships.email) : Promise.resolve([]),
      canReadUsers ? db.select().from(companyInvitations).where(eq(companyInvitations.companyId, companyId)).orderBy(desc(companyInvitations.id)).limit(50) : Promise.resolve([]),
      canReadUsers ? db.select({
        id: companyAgentCodes.id,
        companyId: companyAgentCodes.companyId,
        label: companyAgentCodes.label,
        agentRole: companyAgentCodes.agentRole,
        active: companyAgentCodes.active,
        expiresAt: companyAgentCodes.expiresAt,
        lastUsedAt: companyAgentCodes.lastUsedAt,
        createdBy: companyAgentCodes.createdBy,
        createdAt: companyAgentCodes.createdAt,
      }).from(companyAgentCodes).where(eq(companyAgentCodes.companyId, companyId)).orderBy(desc(companyAgentCodes.id)) : Promise.resolve([]),
      canReadAudit ? db.select().from(auditEvents).where(and(eq(auditEvents.entityType, "company"), eq(auditEvents.entityId, companyId))).orderBy(desc(auditEvents.id)).limit(100) : Promise.resolve([]),
    ]);
  const roleIds = new Set(roles.map((role) => role.id));
  return Response.json({
    company,
    sites,
    departments,
    processes,
    processLinks: links,
    roles: roles.map((role) => ({
      ...role,
      permissions: permissions
        .filter((entry) => roleIds.has(entry.roleId) && entry.roleId === role.id && entry.allowed)
        .map((entry) => entry.permissionKey),
    })),
    memberships,
    invitations,
    agentCodes,
    auditEvents: auditRows,
    permissionCatalog: COMPANY_PERMISSIONS.map(([key, label, group]) => ({ key, label, group })),
    access: {
      isSuperAdmin: session.isSuperAdmin,
      permissions: session.isSuperAdmin
        ? COMPANY_PERMISSIONS.map(([key]) => key)
        : session.memberships.find((entry) => entry.companyId === companyId)?.permissions ?? [],
    },
  });
}

export async function POST(request: Request) {
  const payload = (await request.json()) as Record<string, unknown>;
  const companyId = Number(payload.companyId);
  const action = clean(payload.action, 80);
  if (!companyId || !action) return error("Entreprise et action obligatoires");
  const permission =
    action === "updateIdentity"
      ? "company.identity.write"
      : ["upsertSite", "upsertDepartment"].includes(action)
        ? "company.organization.write"
        : ["upsertProcess", "linkProcess"].includes(action)
          ? "company.processes.write"
          : "company.users.manage";
  const session = await authorize(companyId, permission);
  if (session instanceof Response) return session;
  const db = getDb();

  if (action === "updateIdentity") {
    const name = clean(payload.name, 180);
    if (!name) return error("La raison sociale est obligatoire");
    await db.update(companies).set({
      name,
      tradeName: clean(payload.tradeName, 180),
      legalForm: clean(payload.legalForm, 80),
      registrationNumber: clean(payload.registrationNumber, 100),
      taxId: clean(payload.taxId, 100),
      vatNumber: clean(payload.vatNumber, 100),
      category: clean(payload.category, 100),
      industry: clean(payload.industry, 120),
      website: clean(payload.website, 250),
      email: clean(payload.email, 180).toLowerCase(),
      phone: clean(payload.phone, 50),
      mobile: clean(payload.mobile, 50),
      address: clean(payload.address, 400),
      addressComplement: clean(payload.addressComplement, 300),
      postalCode: clean(payload.postalCode, 30),
      city: clean(payload.city, 100),
      region: clean(payload.region, 100),
      country: clean(payload.country, 80) || "Sénégal",
      billingAddress: clean(payload.billingAddress, 500),
      bankName: clean(payload.bankName, 140),
      bankAccount: clean(payload.bankAccount, 140),
      iban: clean(payload.iban, 80),
      bicSwift: clean(payload.bicSwift, 50),
      capitalXof: integer(payload.capitalXof),
      employeeCount: integer(payload.employeeCount),
      managementSystemType: clean(payload.managementSystemType, 180),
      certificationScope: clean(payload.certificationScope, 1500),
      notes: clean(payload.notes, 3000),
    }).where(eq(companies.id, companyId));
    await audit(companyId, "identity_updated", session);
    return Response.json({ ok: true });
  }

  if (action === "upsertSite") {
    const id = Number(payload.id);
    const name = clean(payload.name, 180);
    if (!name) return error("Le nom du site est obligatoire");
    const values = {
      companyId,
      name,
      siteCode: clean(payload.siteCode, 40),
      siteType: clean(payload.siteType, 60) || "operational",
      address: clean(payload.address, 400),
      city: clean(payload.city, 100),
      country: clean(payload.country, 80) || "Sénégal",
      phone: clean(payload.phone, 50),
      email: clean(payload.email, 180).toLowerCase(),
      managerName: clean(payload.managerName, 160),
      latitude: clean(payload.latitude, 40),
      longitude: clean(payload.longitude, 40),
      timezone: clean(payload.timezone, 80) || "Africa/Dakar",
      notes: clean(payload.notes, 1200),
      status: clean(payload.status, 20) === "inactive" ? "inactive" : "active",
    };
    if (id) {
      const [site] = await db.select().from(clientSites).where(and(eq(clientSites.id, id), eq(clientSites.companyId, companyId))).limit(1);
      if (!site) return error("Site introuvable", 404);
      await db.update(clientSites).set(values).where(eq(clientSites.id, id));
    } else await db.insert(clientSites).values(values);
    await audit(companyId, id ? "site_updated" : "site_created", session, { id, name });
    return Response.json({ ok: true });
  }

  if (action === "upsertDepartment") {
    const id = Number(payload.id);
    const code = clean(payload.code, 40).toUpperCase();
    const name = clean(payload.name, 180);
    if (!code || !name) return error("Code et nom du service obligatoires");
    const values = {
      companyId,
      parentId: Number(payload.parentId) || null,
      siteId: Number(payload.siteId) || null,
      code,
      name,
      departmentType: clean(payload.departmentType, 60) || "department",
      managerName: clean(payload.managerName, 160),
      managerEmail: clean(payload.managerEmail, 180).toLowerCase(),
      description: clean(payload.description, 1500),
      status: clean(payload.status, 20) === "inactive" ? "inactive" : "active",
    };
    if (id) {
      const [row] = await db.select().from(companyDepartments).where(and(eq(companyDepartments.id, id), eq(companyDepartments.companyId, companyId))).limit(1);
      if (!row) return error("Service introuvable", 404);
      await db.update(companyDepartments).set(values).where(eq(companyDepartments.id, id));
    } else await db.insert(companyDepartments).values(values);
    await audit(companyId, id ? "department_updated" : "department_created", session, { id, code, name });
    return Response.json({ ok: true });
  }

  if (action === "upsertProcess") {
    const id = Number(payload.id);
    const code = clean(payload.code, 40).toUpperCase();
    const name = clean(payload.name, 180);
    if (!code || !name) return error("Code et nom du processus obligatoires");
    const values = {
      companyId,
      departmentId: Number(payload.departmentId) || null,
      code,
      name,
      processType: ["management", "core", "support"].includes(clean(payload.processType, 30)) ? clean(payload.processType, 30) : "core",
      ownerName: clean(payload.ownerName, 160),
      purpose: clean(payload.purpose, 1500),
      inputs: clean(payload.inputs, 1500),
      outputs: clean(payload.outputs, 1500),
      kpis: clean(payload.kpis, 1500),
      risks: clean(payload.risks, 1500),
      interactions: clean(payload.interactions, 1500),
      status: clean(payload.status, 20) === "inactive" ? "inactive" : "active",
      version: clean(payload.version, 30) || "1.0",
      reviewDate: clean(payload.reviewDate, 20),
    };
    if (id) {
      const [row] = await db.select().from(managementProcesses).where(and(eq(managementProcesses.id, id), eq(managementProcesses.companyId, companyId))).limit(1);
      if (!row) return error("Processus introuvable", 404);
      await db.update(managementProcesses).set(values).where(eq(managementProcesses.id, id));
    } else await db.insert(managementProcesses).values(values);
    await audit(companyId, id ? "process_updated" : "process_created", session, { id, code, name });
    return Response.json({ ok: true });
  }

  if (action === "linkProcess") {
    const id = Number(payload.id);
    const fromProcessId = Number(payload.fromProcessId);
    const toProcessId = Number(payload.toProcessId);
    if (!fromProcessId || !toProcessId || fromProcessId === toProcessId)
      return error("Sélectionnez deux processus distincts");
    const rows = await Promise.all([fromProcessId, toProcessId].map((id) =>
      db.select().from(managementProcesses).where(and(eq(managementProcesses.id, id), eq(managementProcesses.companyId, companyId))).limit(1),
    ));
    if (!rows[0][0] || !rows[1][0]) return error("Processus invalide", 404);
    const values = {
      companyId,
      fromProcessId,
      toProcessId,
      relationship: clean(payload.relationship, 40) || "feeds",
      label: clean(payload.label, 200),
    };
    if (id) {
      const [link] = await db.select().from(processLinks).where(and(eq(processLinks.id, id), eq(processLinks.companyId, companyId))).limit(1);
      if (!link) return error("Interaction introuvable", 404);
      await db.update(processLinks).set(values).where(eq(processLinks.id, id));
    } else {
      await db.insert(processLinks).values(values).onConflictDoNothing();
    }
    await audit(companyId, id ? "process_link_updated" : "processes_linked", session, { id, fromProcessId, toProcessId });
    return Response.json({ ok: true });
  }

  if (action === "upsertRole") {
    const id = Number(payload.id);
    const name = clean(payload.name, 140);
    const code = clean(payload.code, 60).toLowerCase().replace(/[^a-z0-9_]+/g, "_");
    const selected = Array.isArray(payload.permissions)
      ? payload.permissions.map((entry) => clean(entry, 100)).filter((entry) => COMPANY_PERMISSIONS.some(([key]) => key === entry))
      : [];
    if (!name || !code) return error("Code et nom du rôle obligatoires");
    let roleId = id;
    if (id) {
      const [role] = await db.select().from(companyRoles).where(and(eq(companyRoles.id, id), eq(companyRoles.companyId, companyId))).limit(1);
      if (!role) return error("Rôle introuvable", 404);
      await db.update(companyRoles).set({ name, description: clean(payload.description, 600) }).where(eq(companyRoles.id, id));
    } else {
      const [role] = await db.insert(companyRoles).values({ companyId, code, name, description: clean(payload.description, 600) }).returning();
      roleId = role.id;
    }
    await db.delete(rolePermissions).where(eq(rolePermissions.roleId, roleId));
    if (selected.length) await db.insert(rolePermissions).values(selected.map((permissionKey) => ({ roleId, permissionKey, allowed: true })));
    await audit(companyId, id ? "role_updated" : "role_created", session, { roleId, name });
    return Response.json({ ok: true });
  }

  if (action === "inviteUser") {
    await ensureDefaultRoles(companyId);
    const email = clean(payload.email, 180).toLowerCase();
    const roleId = Number(payload.roleId);
    if (!email || !email.includes("@") || !roleId) return error("E-mail et rôle obligatoires");
    const [role] = await db.select().from(companyRoles).where(and(eq(companyRoles.id, roleId), eq(companyRoles.companyId, companyId))).limit(1);
    if (!role) return error("Rôle invalide", 404);
    const siteId = Number(payload.siteId) || null;
    const departmentId = Number(payload.departmentId) || null;
    const token = crypto.randomUUID().replaceAll("-", "") + crypto.randomUUID().replaceAll("-", "");
    const expiresAt = new Date(Date.now() + 7 * 86400000).toISOString();
    await db.insert(companyMemberships).values({
      companyId,
      email,
      displayName: clean(payload.displayName, 160),
      jobTitle: clean(payload.jobTitle, 160),
      roleId,
      siteId,
      departmentId,
      status: "invited",
      invitedBy: session.user.email.toLowerCase(),
    }).onConflictDoUpdate({
      target: [companyMemberships.companyId, companyMemberships.email],
      set: { roleId, siteId, departmentId, status: "invited", invitedBy: session.user.email.toLowerCase(), invitedAt: new Date().toISOString() },
    });
    await db.insert(companyInvitations).values({
      companyId,
      email,
      roleId,
      siteId,
      departmentId,
      token,
      expiresAt,
      invitedBy: session.user.email.toLowerCase(),
    });
    await audit(companyId, "user_invited", session, { email, roleId });
    return Response.json({ ok: true, invitationUrl: `/invite/${token}`, expiresAt });
  }

  if (action === "updateMembership") {
    const id = Number(payload.id);
    const [membership] = await db.select().from(companyMemberships).where(and(eq(companyMemberships.id, id), eq(companyMemberships.companyId, companyId))).limit(1);
    if (!membership) return error("Utilisateur introuvable", 404);
    const roleId = Number(payload.roleId) || membership.roleId;
    const [role] = await db.select().from(companyRoles).where(and(eq(companyRoles.id, roleId), eq(companyRoles.companyId, companyId))).limit(1);
    if (!role) return error("Rôle invalide", 404);
    const status = ["active", "suspended", "revoked"].includes(clean(payload.status, 20)) ? clean(payload.status, 20) : membership.status;
    await db.update(companyMemberships).set({ roleId, status, siteId: Number(payload.siteId) || null, departmentId: Number(payload.departmentId) || null }).where(eq(companyMemberships.id, id));
    await audit(companyId, "membership_updated", session, { email: membership.email, roleId, status });
    return Response.json({ ok: true });
  }

  if (action === "createAgentCode") {
    const label = clean(payload.label, 160);
    const agentRole = ["technician", "workshop_manager", "maintenance_manager", "auditor"].includes(clean(payload.agentRole, 40))
      ? clean(payload.agentRole, 40)
      : "technician";
    const agentCode = normalizeAgentCode(payload.agentCode);
    const expiresAt = clean(payload.expiresAt, 40);
    if (!label || !/^[A-Z0-9-]{6,32}$/.test(agentCode))
      return error("Nom obligatoire et code de 6 à 32 caractères (lettres, chiffres ou tiret)");
    const [row] = await db.insert(companyAgentCodes).values({
      companyId,
      label,
      agentRole,
      secretHash: await hashAgentCode(agentCode),
      expiresAt,
      createdBy: session.user.email.toLowerCase(),
    }).returning({ id: companyAgentCodes.id });
    await audit(companyId, "agent_code_created", session, { id: row.id, label, agentRole, expiresAt });
    return Response.json({ ok: true });
  }

  if (action === "setAgentCodeStatus") {
    const id = Number(payload.id);
    const [code] = await db.select().from(companyAgentCodes).where(and(eq(companyAgentCodes.id, id), eq(companyAgentCodes.companyId, companyId))).limit(1);
    if (!code) return error("Code agent introuvable", 404);
    const active = payload.active === true || String(payload.active) === "true";
    await db.update(companyAgentCodes).set({ active }).where(eq(companyAgentCodes.id, id));
    await audit(companyId, active ? "agent_code_activated" : "agent_code_suspended", session, { id, label: code.label });
    return Response.json({ ok: true });
  }

  return error("Action non prise en charge", 404);
}
