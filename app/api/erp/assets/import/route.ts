import { and, eq } from "drizzle-orm";
import { getDb } from "../../../../../db";
import {
  assetTypes,
  assetTypeTemplateLinks,
  auditEvents,
  clientSites,
  clients,
  maintenanceAssets,
} from "../../../../../db/schema";
import { initializeRegulatoryAsset } from "../../../../../lib/regulatory-scheduling";
import { canAccessCompany, getErpSession } from "../../../../crm/auth";

const error = (message: string, status = 400) =>
  Response.json({ error: message }, { status });
const clean = (value: unknown, max = 500) =>
  String(value || "").trim().slice(0, max);

function parseLine(line: string, separator: string) {
  const cells: string[] = [];
  let value = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"' && line[index + 1] === '"' && quoted) {
      value += '"';
      index += 1;
    } else if (char === '"') quoted = !quoted;
    else if (char === separator && !quoted) {
      cells.push(value.trim());
      value = "";
    } else value += char;
  }
  cells.push(value.trim());
  return cells;
}

function parseCsv(text: string) {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim());
  if (lines.length < 2) return [];
  const separator = (lines[0].match(/;/g) || []).length > (lines[0].match(/,/g) || []).length ? ";" : ",";
  const headers = parseLine(lines[0], separator).map((header) => header.toLowerCase().replace(/[\s_-]+/g, ""));
  return lines.slice(1).map((line, index) => {
    const cells = parseLine(line, separator);
    return {
      line: index + 2,
      values: Object.fromEntries(headers.map((header, cell) => [header, cells[cell] || ""])),
    };
  });
}

export async function POST(request: Request) {
  const session = await getErpSession();
  if (!session) return error("Accès refusé", 403);
  const form = await request.formData();
  const file = form.get("file");
  const companyId = Number(form.get("companyId"));
  const clientId = Number(form.get("clientId"));
  const siteId = Number(form.get("siteId")) || null;
  const assetTypeId = Number(form.get("assetTypeId")) || null;
  if (!(file instanceof File) || !companyId || !clientId) return error("Fichier, entreprise et client obligatoires");
  if (file.size <= 0 || file.size > 2 * 1024 * 1024) return error("Le CSV doit peser moins de 2 Mo", 413);
  if (!canAccessCompany(session, companyId, "maintenance.write")) return error("Import non autorisé", 403);

  const db = getDb();
  const [client] = await db.select().from(clients).where(eq(clients.id, clientId)).limit(1);
  if (!client || client.companyId !== companyId) return error("Le client ne correspond pas à l’entreprise");
  if (siteId) {
    const [site] = await db.select().from(clientSites).where(eq(clientSites.id, siteId)).limit(1);
    if (!site || site.companyId !== companyId) return error("Le site ne correspond pas à l’entreprise");
  }
  let typeName = "Équipement";
  let inferredRegulatory = false;
  if (assetTypeId) {
    const [type] = await db.select().from(assetTypes).where(eq(assetTypes.id, assetTypeId)).limit(1);
    if (!type || type.companyId !== companyId) return error("Type d’actif invalide");
    typeName = type.name;
    const [requiredTemplate] = await db
      .select({ id: assetTypeTemplateLinks.id })
      .from(assetTypeTemplateLinks)
      .where(and(eq(assetTypeTemplateLinks.assetTypeId, assetTypeId), eq(assetTypeTemplateLinks.required, true)))
      .limit(1);
    inferredRegulatory = Boolean(requiredTemplate);
  }

  const rows = parseCsv(await file.text());
  if (!rows.length) return error("Le CSV doit contenir une ligne d’en-tête et au moins un actif");
  if (rows.length > 500) return error("Un import est limité à 500 actifs", 413);
  const created: number[] = [];
  const errors: Array<{ line: number; message: string }> = [];
  for (const row of rows) {
    const values = row.values;
    const name = clean(values.name || values.nom || values.designation, 220);
    if (!name) {
      errors.push({ line: row.line, message: "Désignation manquante" });
      continue;
    }
    const uniqueCode = clean(values.code || values.uniquecode || values.idunique, 80) || `AST-${new Date().getFullYear()}-${String(Date.now() + row.line).slice(-7)}`;
    const regulatoryRequired = inferredRegulatory || ["oui", "yes", "true", "1"].includes(String(values.reglementaire || values.soumiscontrole || "").toLowerCase());
    const frequency = Math.min(60, Math.max(1, Number(values.periodicitemois || values.frequence || 12) || 12));
    const nextControlAt = clean(values.prochaincontrole || values.prochaineecheance, 20);
    try {
      const [asset] = await db.insert(maintenanceAssets).values({
        clientId,
        companyId,
        siteId,
        assetTypeId,
        uniqueCode,
        name,
        assetType: clean(values.type, 80) || typeName,
        manufacturer: clean(values.manufacturer || values.fabricant || values.marque, 100),
        model: clean(values.model || values.modele, 100),
        serialNumber: clean(values.serialnumber || values.numerodeserie || values.serie, 100),
        location: clean(values.location || values.localisation || values.emplacement, 200),
        status: ["operational", "maintenance", "attention", "out_of_service"].includes(values.status) ? values.status : "operational",
        maintenancePlan: regulatoryRequired ? "regulatory" : "preventive",
        regulatoryRequired,
        autoReschedule: true,
        controlFrequencyMonths: frequency,
        reminderDaysBefore: Math.min(180, Math.max(1, Number(values.alertejours || 30) || 30)),
        nextControlAt,
        qrToken: crypto.randomUUID().replaceAll("-", ""),
      }).returning();
      await initializeRegulatoryAsset(db, asset, session.user.email, nextControlAt);
      created.push(asset.id);
    } catch {
      errors.push({ line: row.line, message: `Code « ${uniqueCode} » déjà utilisé ou ligne invalide` });
    }
  }
  await db.insert(auditEvents).values({
    entityType: "company",
    entityId: companyId,
    action: "assets_imported",
    actor: session.user.email.toLowerCase(),
    metadataJson: JSON.stringify({ created: created.length, errors: errors.length, filename: file.name }),
  });
  return Response.json({ created: created.length, errors }, { status: created.length ? 201 : 400 });
}
