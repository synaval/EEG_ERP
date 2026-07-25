import { and, desc, eq, isNull } from "drizzle-orm";
import { getDb } from "../../../../db";
import { notifications } from "../../../../db/schema";
import { getErpSession, resolveTenantScope } from "../../../crm/auth";

export async function GET(request: Request) {
  const session = await getErpSession();
  const user = session?.user;
  if (!session || !user)
    return Response.json({ error: "Accès refusé" }, { status: 403 });
  const scope = resolveTenantScope(
    session,
    Number(new URL(request.url).searchParams.get("tenantId")) || null,
  );
  if (!scope.valid)
    return Response.json(
      { error: "Tenant hors de votre périmètre" },
      { status: 403 },
    );
  const rows = await getDb()
    .select()
    .from(notifications)
    .where(
      scope.mode === "network"
        ? eq(notifications.userEmail, user.email.toLowerCase())
        : and(
            eq(notifications.userEmail, user.email.toLowerCase()),
            scope.activeCompanyId
              ? eq(notifications.companyId, scope.activeCompanyId)
              : isNull(notifications.companyId),
          ),
    )
    .orderBy(desc(notifications.id))
    .limit(40);
  return Response.json({ notifications: rows, unread: rows.filter(row => !row.isRead).length });
}

export async function POST(request: Request) {
  const session = await getErpSession();
  const user = session?.user;
  if (!session || !user)
    return Response.json({ error: "Accès refusé" }, { status: 403 });
  const body = await request.json() as {
    id?: number;
    all?: boolean;
    tenantScopeId?: number;
  };
  const scope = resolveTenantScope(
    session,
    Number(body.tenantScopeId) || null,
  );
  if (!scope.valid)
    return Response.json(
      { error: "Tenant hors de votre périmètre" },
      { status: 403 },
    );
  const db = getDb();
  const scopedUserCondition =
    scope.mode === "network"
      ? eq(notifications.userEmail, user.email.toLowerCase())
      : and(
          eq(notifications.userEmail, user.email.toLowerCase()),
          scope.activeCompanyId
            ? eq(notifications.companyId, scope.activeCompanyId)
            : isNull(notifications.companyId),
        );
  if (body.all)
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(scopedUserCondition);
  else if (body.id)
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(
        and(
          eq(notifications.id, body.id),
          scopedUserCondition,
        ),
      );
  return Response.json({ ok: true });
}
