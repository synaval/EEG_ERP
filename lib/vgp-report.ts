import { desc, eq } from "drizzle-orm";
import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb } from "pdf-lib";
import QRCode from "qrcode";
import { getDb } from "../db";
import {
  clients,
  companies,
  inspectionResponses,
  inspectionRuns,
  inspectionTemplateItems,
  inspectionTemplates,
  interventions,
  maintenanceAssets,
  signatures,
} from "../db/schema";
import { getBucket } from "./storage";

const wine = rgb(0.655, 0.141, 0.212),
  graphite = rgb(0.176, 0.184, 0.196),
  steel = rgb(0.596, 0.6, 0.596),
  pale = rgb(0.96, 0.96, 0.95);
const clean = (value: unknown) =>
  String(value || "—")
    .replace(/[’‘]/g, "'")
    .replace(/[–—]/g, "-")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "?");
export const formatDate = (value: unknown) => {
  if (!value) return "—";
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.valueOf())
    ? clean(value)
    : parsed.toLocaleDateString("fr-FR", {
        dateStyle: "long",
        timeZone: "Africa/Dakar",
      });
};
const statusLabel: Record<string, string> = {
  conform: "CONFORME",
  reservations: "CONFORME AVEC RÉSERVES",
  non_compliant: "NON CONFORME",
  pending: "EN COURS",
};
const resultLabel: Record<string, string> = {
  conform: "Conforme",
  nonconform: "Non conforme",
  na: "Non applicable",
};

export async function loadInspection(runId: number) {
  const db = getDb();
  const [run] = await db
    .select()
    .from(inspectionRuns)
    .where(eq(inspectionRuns.id, runId))
    .limit(1);
  if (!run) return null;
  const [[intervention], [asset], [template], responses] = await Promise.all([
    db
      .select()
      .from(interventions)
      .where(eq(interventions.id, run.interventionId))
      .limit(1),
    db
      .select()
      .from(maintenanceAssets)
      .where(eq(maintenanceAssets.id, run.assetId))
      .limit(1),
    db
      .select()
      .from(inspectionTemplates)
      .where(eq(inspectionTemplates.id, run.templateId))
      .limit(1),
    db
      .select()
      .from(inspectionResponses)
      .where(eq(inspectionResponses.runId, runId)),
  ]);
  if (!intervention || !asset || !template) return null;
  const [items, [client], companyRows, signed] = await Promise.all([
    db
      .select()
      .from(inspectionTemplateItems)
      .where(eq(inspectionTemplateItems.templateId, template.id))
      .orderBy(inspectionTemplateItems.sortOrder),
    db
      .select()
      .from(clients)
      .where(eq(clients.id, intervention.clientId))
      .limit(1),
    intervention.companyId
      ? db
          .select()
          .from(companies)
          .where(eq(companies.id, intervention.companyId))
          .limit(1)
      : Promise.resolve([]),
    db
      .select()
      .from(signatures)
      .where(eq(signatures.entityId, intervention.id)),
  ]);
  return {
    run,
    intervention,
    asset,
    template,
    items,
    responses,
    client,
    company: companyRows[0] || null,
    signature: signed.find((row) => row.entityType === "intervention") || null,
  };
}

function wrap(text: string, max: number) {
  const words = clean(text).split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    if (`${line} ${word}`.trim().length > max) {
      if (line) lines.push(line);
      line = word;
    } else line = `${line} ${word}`.trim();
  }
  if (line) lines.push(line);
  return lines;
}
function header(
  page: PDFPage,
  bold: PDFFont,
  regular: PDFFont,
  reference: string,
) {
  page.drawRectangle({
    x: 0,
    y: 770,
    width: 595.28,
    height: 72,
    color: graphite,
  });
  page.drawRectangle({ x: 0, y: 764, width: 595.28, height: 6, color: wine });
  page.drawText("EXPLOIT ENGINEERING GROUP", {
    x: 36,
    y: 806,
    size: 16,
    font: bold,
    color: rgb(1, 1, 1),
  });
  page.drawText("RAPPORT DE VÉRIFICATION GÉNÉRALE PÉRIODIQUE", {
    x: 36,
    y: 787,
    size: 8.5,
    font: regular,
    color: rgb(0.88, 0.88, 0.87),
  });
  page.drawText(reference, {
    x: 445,
    y: 798,
    size: 9,
    font: bold,
    color: rgb(1, 1, 1),
  });
  page.drawText(
    "Ouakam, Dakar, Sénégal · +221 33 866 04 04 · exploit.engin@gmail.com",
    { x: 36, y: 30, size: 7, font: regular, color: steel },
  );
  page.drawLine({
    start: { x: 36, y: 47 },
    end: { x: 559, y: 47 },
    thickness: 0.5,
    color: steel,
  });
}

export async function buildVgpReport(
  runId: number,
  origin = "https://exploit-engineering.nordikperform.chatgpt.site",
) {
  const data = await loadInspection(runId);
  if (!data) return null;
  const pdf = await PDFDocument.create(),
    regular = await pdf.embedFont(StandardFonts.Helvetica),
    bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const reference = `EEG-VGP-${String(runId).padStart(6, "0")}`;
  let page = pdf.addPage([595.28, 841.89]);
  header(page, bold, regular, reference);
  let y = 732;
  const ensure = (height: number) => {
    if (y - height < 65) {
      page = pdf.addPage([595.28, 841.89]);
      header(page, bold, regular, reference);
      y = 732;
    }
  };
  const title = (value: string) => {
    ensure(32);
    page.drawText(value.toUpperCase(), {
      x: 36,
      y,
      size: 9,
      font: bold,
      color: wine,
    });
    y -= 22;
  };
  const row = (label: string, value: unknown) => {
    ensure(20);
    page.drawText(clean(label), {
      x: 36,
      y,
      size: 8.5,
      font: bold,
      color: graphite,
    });
    const lines = wrap(clean(value), 72).slice(0, 3);
    lines.forEach((line, index) =>
      page.drawText(line, {
        x: 165,
        y: y - index * 13,
        size: 8.5,
        font: regular,
        color: graphite,
      }),
    );
    y -= Math.max(18, lines.length * 13 + 3);
  };
  title("Identification du contrôle");
  row("Référence", reference);
  row("Modèle", data.template.name);
  row("Contrôleur", data.run.inspectorName);
  row(
    "Date du contrôle",
    formatDate(data.run.completedAt || data.run.startedAt),
  );
  row("Prochaine échéance", formatDate(data.run.nextDueDate));
  title("Client et équipement");
  row(
    "Compte client",
    data.company?.name || data.client?.company || data.client?.name,
  );
  row("Contact", data.client?.name);
  row("Intervention", data.intervention.title);
  row("Site", data.intervention.site || data.asset.location);
  row("Équipement", data.asset.name);
  row(
    "Type / fabricant",
    `${data.asset.assetType} · ${data.asset.manufacturer || "—"} ${data.asset.model || ""}`,
  );
  row("N° de série", data.asset.serialNumber);
  row("Identifiant QR", data.asset.qrToken);
  const reportQr = data.asset.qrToken
    ? await pdf.embedPng(
        decodeDataUrl(
          await QRCode.toDataURL(
            `${origin}/api/public/equipment/${data.asset.qrToken}/report`,
            { errorCorrectionLevel: "H", margin: 1, width: 500 },
          ),
        ),
      )
    : null;
  ensure(92);
  page.drawRectangle({
    x: 36,
    y: y - 78,
    width: 523,
    height: 86,
    color:
      data.run.verdict === "non_compliant"
        ? rgb(0.99, 0.9, 0.91)
        : data.run.verdict === "reservations"
          ? rgb(1, 0.95, 0.84)
          : rgb(0.89, 0.96, 0.92),
  });
  page.drawText("CONCLUSION", {
    x: 50,
    y: y - 22,
    size: 8,
    font: bold,
    color: graphite,
  });
  page.drawText(statusLabel[data.run.verdict] || clean(data.run.verdict), {
    x: 50,
    y: y - 43,
    size: 15,
    font: bold,
    color:
      data.run.verdict === "non_compliant"
        ? wine
        : data.run.verdict === "reservations"
          ? rgb(0.7, 0.43, 0.04)
          : rgb(0.06, 0.42, 0.23),
  });
  page.drawText("Sceller et vérifier le rapport", {
    x: 50,
    y: y - 63,
    size: 7,
    font: regular,
    color: graphite,
  });
  if (reportQr)
    page.drawImage(reportQr, { x: 483, y: y - 70, width: 62, height: 62 });
  y -= 98;
  title("Checklist de vérification");
  const responseByItem = new Map(
    data.responses.map((response) => [response.itemId, response]),
  );
  let lastSection = "";
  for (const item of data.items) {
    const response = responseByItem.get(item.id);
    if (item.section !== lastSection) {
      ensure(27);
      page.drawRectangle({
        x: 36,
        y: y - 16,
        width: 523,
        height: 21,
        color: pale,
      });
      page.drawText(clean(item.section), {
        x: 44,
        y: y - 10,
        size: 8,
        font: bold,
        color: graphite,
      });
      y -= 28;
      lastSection = item.section;
    }
    const labelLines = wrap(item.label, 55).slice(0, 2);
    const obsLines = wrap(response?.observation || "", 42).slice(0, 2);
    const height = Math.max(
      26,
      labelLines.length * 11 + 10,
      obsLines.length * 10 + 10,
    );
    ensure(height);
    labelLines.forEach((line, index) =>
      page.drawText(line, {
        x: 42,
        y: y - index * 11,
        size: 7.8,
        font: regular,
        color: graphite,
      }),
    );
    page.drawText(resultLabel[response?.result || ""] || "—", {
      x: 352,
      y,
      size: 7.5,
      font: bold,
      color: response?.result === "nonconform" ? wine : graphite,
    });
    obsLines.forEach((line, index) =>
      page.drawText(line, {
        x: 435,
        y: y - index * 10,
        size: 6.8,
        font: regular,
        color: steel,
      }),
    );
    page.drawLine({
      start: { x: 36, y: y - height + 6 },
      end: { x: 559, y: y - height + 6 },
      thickness: 0.3,
      color: steel,
    });
    y -= height;
  }
  title("Traçabilité et scellement");
  row("Empreinte SHA-256", data.run.reportHash);
  row(
    "Statut",
    data.run.status === "completed"
      ? "Rapport clôturé et verrouillé"
      : "Brouillon",
  );
  row(
    "Signature client",
    data.signature
      ? `${data.signature.signerName} · ${formatDate(data.signature.signedAt)}`
      : "Non recueillie",
  );
  if (data.signature) {
    const stored = await getBucket().get(data.signature.objectKey);
    if (stored) {
      try {
        ensure(70);
        const image = await pdf.embedPng(
          await new Response(stored.body).arrayBuffer(),
        );
        const scale = Math.min(160 / image.width, 55 / image.height);
        page.drawImage(image, {
          x: 360,
          y: y - 55,
          width: image.width * scale,
          height: image.height * scale,
        });
        y -= 65;
      } catch {}
    }
  }
  const bytes = await pdf.save();
  return { bytes, filename: `rapport-vgp-${runId}.pdf`, data };
}

function decodeDataUrl(value: string) {
  const base64 = value.split(",")[1] || "";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1)
    bytes[index] = binary.charCodeAt(index);
  return bytes;
}

export async function buildMacaron(assetId: number, origin: string) {
  const db = getDb();
  const [asset] = await db
    .select()
    .from(maintenanceAssets)
    .where(eq(maintenanceAssets.id, assetId))
    .limit(1);
  if (!asset || !asset.qrToken) return null;
  const [run] = await db
    .select()
    .from(inspectionRuns)
    .where(eq(inspectionRuns.assetId, assetId))
    .orderBy(desc(inspectionRuns.id))
    .limit(1);
  const publicUrl = `${origin}/equipment/${asset.qrToken}`;
  const qr = decodeDataUrl(
    await QRCode.toDataURL(publicUrl, {
      errorCorrectionLevel: "H",
      margin: 1,
      width: 800,
      color: { dark: "#2D2F32", light: "#FFFFFF" },
    }),
  );
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([297.64, 419.53]);
  const regular = await pdf.embedFont(StandardFonts.Helvetica),
    bold = await pdf.embedFont(StandardFonts.HelveticaBold),
    image = await pdf.embedPng(qr);
  page.drawRectangle({
    x: 0,
    y: 0,
    width: 297.64,
    height: 419.53,
    color: rgb(1, 1, 1),
  });
  page.drawRectangle({
    x: 0,
    y: 349,
    width: 297.64,
    height: 70,
    color: graphite,
  });
  page.drawRectangle({ x: 0, y: 341, width: 297.64, height: 8, color: wine });
  page.drawText("EXPLOIT ENGINEERING", {
    x: 20,
    y: 388,
    size: 13,
    font: bold,
    color: rgb(1, 1, 1),
  });
  page.drawText("MACARON DE CONTRÔLE VGP", {
    x: 20,
    y: 369,
    size: 8,
    font: regular,
    color: rgb(0.9, 0.9, 0.9),
  });
  page.drawImage(image, { x: 62, y: 130, width: 174, height: 174 });
  const valid =
    run?.verdict === "conform" && new Date(run.nextDueDate) > new Date();
  page.drawRectangle({
    x: 20,
    y: 309,
    width: 257,
    height: 28,
    color: valid ? rgb(0.08, 0.47, 0.25) : wine,
  });
  page.drawText(valid ? "CONTRÔLE À JOUR" : "CONTRÔLE À VÉRIFIER", {
    x: 62,
    y: 318,
    size: 12,
    font: bold,
    color: rgb(1, 1, 1),
  });
  page.drawText(clean(asset.name).slice(0, 42), {
    x: 20,
    y: 105,
    size: 13,
    font: bold,
    color: graphite,
  });
  page.drawText(`Réf. ${clean(asset.serialNumber || asset.id)}`, {
    x: 20,
    y: 87,
    size: 9,
    font: regular,
    color: steel,
  });
  page.drawText(`Valide jusqu'au ${formatDate(run?.nextDueDate)}`, {
    x: 20,
    y: 67,
    size: 10,
    font: bold,
    color: wine,
  });
  page.drawText(
    "Scannez pour vérifier l'authenticité du contrôle et consulter le rapport.",
    { x: 20, y: 42, size: 7.5, font: regular, color: graphite },
  );
  page.drawText("+221 33 866 04 04 · exploit.engin@gmail.com", {
    x: 20,
    y: 22,
    size: 7,
    font: regular,
    color: steel,
  });
  const bytes = await pdf.save();
  return {
    bytes,
    filename: `macaron-vgp-${asset.id}.pdf`,
    asset,
    run,
    publicUrl,
  };
}
