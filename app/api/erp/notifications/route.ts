import { and, desc, eq } from "drizzle-orm";
import { getDb } from "../../../../db";
import { notifications } from "../../../../db/schema";
import { getCrmUser } from "../../../crm/auth";

export async function GET() {
  const user = await getCrmUser();
  if (!user) return Response.json({ error: "Accès refusé" }, { status: 403 });
  const rows = await getDb().select().from(notifications).where(eq(notifications.userEmail, user.email.toLowerCase())).orderBy(desc(notifications.id)).limit(40);
  return Response.json({ notifications: rows, unread: rows.filter(row => !row.isRead).length });
}

export async function POST(request: Request) {
  const user = await getCrmUser();
  if (!user) return Response.json({ error: "Accès refusé" }, { status: 403 });
  const body = await request.json() as { id?: number; all?: boolean };
  const db = getDb();
  if (body.all) await db.update(notifications).set({ isRead: true }).where(eq(notifications.userEmail, user.email.toLowerCase()));
  else if (body.id) await db.update(notifications).set({ isRead: true }).where(and(eq(notifications.id, body.id), eq(notifications.userEmail, user.email.toLowerCase())));
  return Response.json({ ok: true });
}
