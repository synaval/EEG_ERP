import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "../../db";
import {
  companyMemberships,
  companyRoles,
  rolePermissions,
} from "../../db/schema";
import { getChatGPTUser } from "../chatgpt-auth";

const SUPER_ADMINS = new Set([
  "nordikperform@gmail.com",
  "exploit.engin@gmail.com",
]);

export type ErpSession = {
  user: NonNullable<Awaited<ReturnType<typeof getChatGPTUser>>>;
  isSuperAdmin: boolean;
  memberships: Array<{
    id: number;
    companyId: number;
    roleId: number;
    roleCode: string;
    roleName: string;
    siteId: number | null;
    departmentId: number | null;
    permissions: string[];
  }>;
};

export async function getErpSession(): Promise<ErpSession | null> {
  const user = await getChatGPTUser();
  if (!user) return null;
  const email = user.email.toLowerCase();
  if (SUPER_ADMINS.has(email)) {
    return { user, isSuperAdmin: true, memberships: [] };
  }
  const db = getDb();
  const rows = await db
    .select({
      id: companyMemberships.id,
      companyId: companyMemberships.companyId,
      roleId: companyMemberships.roleId,
      roleCode: companyRoles.code,
      roleName: companyRoles.name,
      siteId: companyMemberships.siteId,
      departmentId: companyMemberships.departmentId,
    })
    .from(companyMemberships)
    .innerJoin(companyRoles, eq(companyMemberships.roleId, companyRoles.id))
    .where(
      and(
        eq(companyMemberships.email, email),
        eq(companyMemberships.status, "active"),
      ),
    );
  if (!rows.length) return null;
  const roleIds = [...new Set(rows.map((row) => row.roleId))];
  const permissions = await db
    .select()
    .from(rolePermissions)
    .where(inArray(rolePermissions.roleId, roleIds));
  return {
    user,
    isSuperAdmin: false,
    memberships: rows.map((row) => ({
      ...row,
      permissions: permissions
        .filter((permission) => permission.roleId === row.roleId && permission.allowed)
        .map((permission) => permission.permissionKey),
    })),
  };
}

export async function getCrmUser() {
  return (await getErpSession())?.user ?? null;
}

export function canAccessCompany(
  session: ErpSession,
  companyId: number,
  permission?: string,
) {
  if (session.isSuperAdmin) return true;
  const membership = session.memberships.find(
    (entry) => entry.companyId === companyId,
  );
  if (!membership) return false;
  return !permission || membership.permissions.includes(permission);
}

export function companyIdsFor(session: ErpSession) {
  return session.memberships.map((entry) => entry.companyId);
}

export type TenantScope = {
  activeCompanyId: number | null;
  mode: "network" | "tenant";
  valid: boolean;
};

export function resolveTenantScope(
  session: ErpSession,
  requestedCompanyId: number | null,
): TenantScope {
  const requested =
    requestedCompanyId && Number.isInteger(requestedCompanyId)
      ? requestedCompanyId
      : null;
  if (session.isSuperAdmin) {
    return {
      activeCompanyId: requested,
      mode: requested ? "tenant" : "network",
      valid: true,
    };
  }
  const allowed = companyIdsFor(session);
  if (requested && !allowed.includes(requested)) {
    return { activeCompanyId: null, mode: "tenant", valid: false };
  }
  const activeCompanyId = requested || allowed[0] || null;
  return {
    activeCompanyId,
    mode: "tenant",
    valid: Boolean(activeCompanyId),
  };
}

export function isSuperAdminEmail(email: string) {
  return SUPER_ADMINS.has(email.toLowerCase());
}
