import { eq, inArray } from "drizzle-orm";
import { getDb } from "../../../../db";
import {
  clientSites,
  clients,
  companies,
  exportJobs,
  hseEvents,
  interventions,
  maintenanceAssets,
  projects,
  qualityRecords,
} from "../../../../db/schema";
import { getErpSession } from "../../../crm/auth";

type ExportRow = Record<string, unknown>;

const resourceLabels: Record<string, string> = {
  companies: "comptes-entreprise",
  clients: "contacts",
  sites: "sites-clients",
  projects: "projets",
  interventions: "interventions",
  assets: "equipements",
  hse: "hse-qualite",
};

function csvCell(value: unknown) {
  if (value === null || value === undefined) return "";
  const text = typeof value === "object" ? JSON.stringify(value) : String(value);
  return /[";\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function toCsv(rows: ExportRow[]) {
  const columns = rows.length ? Array.from(new Set(rows.flatMap((row) => Object.keys(row)))) : ["id"];
  return `\uFEFF${columns.join(";")}\n${rows.map((row) => columns.map((column) => csvCell(row[column])).join(";")).join("\n")}`;
}

export async function GET(request: Request) {
  const session = await getErpSession();
  const user = session?.user;
  if (!session || !user || !session.isSuperAdmin) return Response.json({ error: "Export global réservé aux administrateurs EEG" }, { status: 403 });

  const url = new URL(request.url);
  const resource = url.searchParams.get("resource") || "";
  const format = url.searchParams.get("format") === "json" ? "json" : "csv";
  const tenantId = Number(url.searchParams.get("tenantId")) || null;
  if (!resourceLabels[resource]) return Response.json({ error: "Ressource d’export inconnue" }, { status: 400 });

  const db = getDb();
  let rows: ExportRow[] = [];
  if (tenantId) {
    const [tenant] = await db
      .select({ id: companies.id })
      .from(companies)
      .where(eq(companies.id, tenantId))
      .limit(1);
    if (!tenant)
      return Response.json({ error: "Tenant introuvable" }, { status: 404 });
  }
  if (resource === "companies")
    rows = await db
      .select()
      .from(companies)
      .where(tenantId ? eq(companies.id, tenantId) : undefined) as unknown as ExportRow[];
  if (resource === "clients")
    rows = await db
      .select()
      .from(clients)
      .where(tenantId ? eq(clients.companyId, tenantId) : undefined) as unknown as ExportRow[];
  if (resource === "sites")
    rows = await db
      .select()
      .from(clientSites)
      .where(tenantId ? eq(clientSites.companyId, tenantId) : undefined) as unknown as ExportRow[];
  if (resource === "projects")
    rows = await db
      .select()
      .from(projects)
      .where(tenantId ? eq(projects.companyId, tenantId) : undefined) as unknown as ExportRow[];
  if (resource === "interventions")
    rows = await db
      .select()
      .from(interventions)
      .where(tenantId ? eq(interventions.companyId, tenantId) : undefined) as unknown as ExportRow[];
  if (resource === "assets")
    rows = await db
      .select()
      .from(maintenanceAssets)
      .where(tenantId ? eq(maintenanceAssets.companyId, tenantId) : undefined) as unknown as ExportRow[];
  if (resource === "hse") {
    const projectRows = tenantId
      ? await db
          .select({ id: projects.id })
          .from(projects)
          .where(eq(projects.companyId, tenantId))
      : [];
    const projectIds = projectRows.map((row) => row.id);
    const [hseRows, qualityRows] = await Promise.all([
      db
        .select()
        .from(hseEvents)
        .where(
          tenantId
            ? projectIds.length
              ? inArray(hseEvents.projectId, projectIds)
              : eq(hseEvents.id, -1)
            : undefined,
        ),
      db
        .select()
        .from(qualityRecords)
        .where(
          tenantId
            ? projectIds.length
              ? inArray(qualityRecords.projectId, projectIds)
              : eq(qualityRecords.id, -1)
            : undefined,
        ),
    ]);
    rows = [
      ...hseRows.map((row) => ({ domain: "HSE", ...row })),
      ...qualityRows.map((row) => ({ domain: "Qualité", ...row })),
    ];
  }

  const date = new Date().toISOString().slice(0, 10);
  const filename = `eeg-${resourceLabels[resource]}-${date}.${format}`;
  await db.insert(exportJobs).values({
    resource,
    format,
    recordCount: rows.length,
    filename,
    requestedBy: user.email.toLowerCase(),
    completedAt: new Date().toISOString(),
  });

  const headers = {
    "Cache-Control": "no-store",
    "Content-Disposition": `attachment; filename="${filename}"`,
    "X-Content-Type-Options": "nosniff",
  };
  if (format === "json") return new Response(JSON.stringify(rows, null, 2), { headers: { ...headers, "Content-Type": "application/json; charset=utf-8" } });
  return new Response(toCsv(rows), { headers: { ...headers, "Content-Type": "text/csv; charset=utf-8" } });
}
