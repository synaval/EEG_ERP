import { and, desc, eq } from "drizzle-orm";
import { getDb } from "../../../../../../db";
import {
  companyAgentCodes,
  inspectionRuns,
  maintenanceAssets,
} from "../../../../../../db/schema";
import {
  normalizeAgentCode,
  verifyAgentCode,
} from "../../../../../../lib/agent-codes";
import { buildVgpReport } from "../../../../../../lib/vgp-report";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const payload = (await request.json().catch(() => ({}))) as {
    agentCode?: unknown;
  };
  const agentCode = normalizeAgentCode(payload.agentCode);
  if (agentCode.length < 6 || agentCode.length > 32)
    return Response.json({ error: "Code agent invalide" }, { status: 401 });
  const db = getDb();
  const [asset] = await db
    .select()
    .from(maintenanceAssets)
    .where(eq(maintenanceAssets.qrToken, String(token).slice(0, 80)))
    .limit(1);
  if (!asset)
    return Response.json({ error: "Équipement introuvable" }, { status: 404 });
  if (!asset.companyId)
    return Response.json({ error: "Tenant de l’équipement introuvable" }, { status: 404 });
  const codes = await db
    .select()
    .from(companyAgentCodes)
    .where(
      and(
        eq(companyAgentCodes.companyId, asset.companyId),
        eq(companyAgentCodes.active, true),
      ),
    );
  let matched: typeof companyAgentCodes.$inferSelect | null = null;
  for (const code of codes) {
    if (code.expiresAt && new Date(code.expiresAt).getTime() < Date.now())
      continue;
    if (await verifyAgentCode(agentCode, code.secretHash)) {
      matched = code;
      break;
    }
  }
  if (!matched)
    return Response.json(
      { error: "Code agent incorrect ou habilitation expirée" },
      { status: 401 },
    );
  await db
    .update(companyAgentCodes)
    .set({ lastUsedAt: new Date().toISOString() })
    .where(eq(companyAgentCodes.id, matched.id));
  const [run] = await db
    .select()
    .from(inspectionRuns)
    .where(
      and(
        eq(inspectionRuns.assetId, asset.id),
        eq(inspectionRuns.status, "completed"),
      ),
    )
    .orderBy(desc(inspectionRuns.id))
    .limit(1);
  if (!run)
    return Response.json({ error: "Aucun rapport validé" }, { status: 404 });
  const report = await buildVgpReport(run.id, new URL(request.url).origin);
  if (!report)
    return Response.json({ error: "Rapport introuvable" }, { status: 404 });
  const body = new Uint8Array(report.bytes.byteLength);
  body.set(report.bytes);
  return new Response(body, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${report.filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

export async function GET() {
  return Response.json(
    { error: "Saisissez un code agent depuis la fiche de l’équipement" },
    { status: 405, headers: { Allow: "POST" } },
  );
}
