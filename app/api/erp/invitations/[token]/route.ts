import { and, eq } from "drizzle-orm";
import { getDb } from "../../../../../db";
import {
  auditEvents,
  companies,
  companyInvitations,
  companyMemberships,
  companyRoles,
} from "../../../../../db/schema";
import { getChatGPTUser } from "../../../../chatgpt-auth";

const error = (message: string, status = 400) =>
  Response.json({ error: message }, { status });

async function invitationFor(token: string) {
  return getDb()
    .select({
      id: companyInvitations.id,
      companyId: companyInvitations.companyId,
      email: companyInvitations.email,
      status: companyInvitations.status,
      expiresAt: companyInvitations.expiresAt,
      roleId: companyInvitations.roleId,
      siteId: companyInvitations.siteId,
      departmentId: companyInvitations.departmentId,
      companyName: companies.name,
      roleName: companyRoles.name,
    })
    .from(companyInvitations)
    .innerJoin(companies, eq(companyInvitations.companyId, companies.id))
    .innerJoin(companyRoles, eq(companyInvitations.roleId, companyRoles.id))
    .where(eq(companyInvitations.token, token))
    .limit(1);
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const user = await getChatGPTUser();
  if (!user) return error("Authentification requise", 401);
  const { token } = await params;
  const [invite] = await invitationFor(token);
  if (!invite) return error("Invitation introuvable", 404);
  if (invite.email !== user.email.toLowerCase())
    return error(`Cette invitation est réservée à ${invite.email}`, 403);
  return Response.json({
    invitation: invite,
    expired: new Date(invite.expiresAt).getTime() < Date.now(),
    signedInAs: user.email.toLowerCase(),
  });
}

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const user = await getChatGPTUser();
  if (!user) return error("Authentification requise", 401);
  const { token } = await params;
  const [invite] = await invitationFor(token);
  if (!invite) return error("Invitation introuvable", 404);
  const email = user.email.toLowerCase();
  if (invite.email !== email) return error("Compte ChatGPT non autorisé", 403);
  if (invite.status !== "pending") return error("Cette invitation a déjà été traitée");
  if (new Date(invite.expiresAt).getTime() < Date.now()) return error("Cette invitation a expiré", 410);
  const now = new Date().toISOString();
  const db = getDb();
  await db.update(companyMemberships).set({
    status: "active",
    acceptedAt: now,
    lastAccessAt: now,
    roleId: invite.roleId,
    siteId: invite.siteId,
    departmentId: invite.departmentId,
  }).where(and(eq(companyMemberships.companyId, invite.companyId), eq(companyMemberships.email, email)));
  await db.update(companyInvitations).set({ status: "accepted", acceptedAt: now }).where(eq(companyInvitations.id, invite.id));
  await db.insert(auditEvents).values({
    entityType: "company",
    entityId: invite.companyId,
    action: "invitation_accepted",
    actor: email,
    metadataJson: JSON.stringify({ invitationId: invite.id, roleId: invite.roleId }),
  });
  return Response.json({ ok: true, redirectTo: "/erp" });
}
