import { eq } from "drizzle-orm";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { getDb } from "../../../../../../db";
import {
  attachments,
  clients,
  companies,
  interventions,
  locationEvents,
  projects,
  signatures,
} from "../../../../../../db/schema";
import { getBucket } from "../../../../../../lib/storage";
import { canAccessEntity } from "../../../../../../lib/entity-access";
import { getErpSession } from "../../../../../crm/auth";

const text = (value: unknown) =>
  String(value || "—")
    .replace(/[’‘]/g, "'")
    .replace(/[–—]/g, "-")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "?");
const date = (value: unknown) => {
  if (!value) return "—";
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.valueOf())
    ? String(value)
    : parsed.toLocaleString("fr-FR", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Africa/Dakar",
      });
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getErpSession();
  if (!session) return Response.json({ error: "Accès refusé" }, { status: 403 });
  const { id } = await params;
  const interventionId = Number(id);
  if (!(await canAccessEntity(session, "intervention", interventionId, "interventions.read")))
    return Response.json({ error: "Rapport hors de votre périmètre" }, { status: 403 });
  const db = getDb();
  const [intervention] = await db
    .select()
    .from(interventions)
    .where(eq(interventions.id, interventionId))
    .limit(1);
  if (!intervention)
    return Response.json(
      { error: "Intervention introuvable" },
      { status: 404 },
    );
  const [[client], companyRows, projectRows, positions, signed, files] =
    await Promise.all([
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
      intervention.projectId
        ? db
            .select()
            .from(projects)
            .where(eq(projects.id, intervention.projectId))
            .limit(1)
        : Promise.resolve([]),
      db
        .select()
        .from(locationEvents)
        .where(eq(locationEvents.interventionId, interventionId)),
      db
        .select()
        .from(signatures)
        .where(eq(signatures.entityId, interventionId)),
      db
        .select()
        .from(attachments)
        .where(eq(attachments.entityId, interventionId)),
    ]);
  const company = companyRows[0];
  const project = projectRows[0];
  const signature = signed.find((row) => row.entityType === "intervention");
  const evidence = files.filter((row) => row.entityType === "intervention");

  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595.28, 841.89]);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const navy = rgb(0.176, 0.184, 0.196);
  const orange = rgb(0.655, 0.141, 0.212);
  const gray = rgb(0.35, 0.4, 0.45);
  page.drawRectangle({ x: 0, y: 770, width: 595.28, height: 72, color: navy });
  page.drawRectangle({ x: 0, y: 764, width: 595.28, height: 6, color: orange });
  page.drawText("EXPLOIT ENGINEERING GROUP", {
    x: 38,
    y: 806,
    size: 16,
    font: bold,
    color: rgb(1, 1, 1),
  });
  page.drawText("RAPPORT D'INTERVENTION TERRAIN", {
    x: 38,
    y: 787,
    size: 9,
    font: regular,
    color: rgb(0.82, 0.88, 0.92),
  });
  page.drawText(`EEG-INT-${String(intervention.id).padStart(6, "0")}`, {
    x: 430,
    y: 797,
    size: 10,
    font: bold,
    color: rgb(1, 1, 1),
  });

  let y = 727;
  const section = (title: string) => {
    page.drawText(title.toUpperCase(), {
      x: 38,
      y,
      size: 9,
      font: bold,
      color: orange,
    });
    y -= 23;
  };
  const row = (label: string, value: unknown) => {
    page.drawText(label, { x: 38, y, size: 9, font: bold, color: navy });
    page.drawText(text(value).slice(0, 84), {
      x: 165,
      y,
      size: 9,
      font: regular,
      color: gray,
    });
    y -= 18;
  };
  section("Informations générales");
  row("Objet", intervention.title);
  row("Compte client", company?.name || client?.company || client?.name);
  row("Contact", client?.name);
  row("Adresse client", company?.address || "À renseigner");
  row("Projet", project?.name || "Hors projet");
  row("Site", intervention.site);
  row(
    "Type / priorité",
    `${intervention.interventionType} / ${intervention.priority}`,
  );
  row("Technicien", intervention.technician);
  row("Planification", date(intervention.scheduledAt));
  row("Statut", intervention.status);
  y -= 8;
  section("Traçabilité terrain");
  if (!positions.length) row("GPS", "Aucun point enregistré");
  positions
    .slice(0, 8)
    .forEach((position, index) =>
      row(
        `Point ${index + 1}`,
        `${position.eventType} · ${position.latitude}, ${position.longitude} · ${date(position.capturedAt)} · ±${position.accuracy} m`,
      ),
    );
  y -= 8;
  section("Compte rendu et preuves");
  const reportLines =
    text(intervention.report || "Compte rendu à compléter dans l'ERP.").match(
      /.{1,95}(?:\s|$)/g,
    ) || [];
  reportLines.slice(0, 5).forEach((line) => {
    page.drawText(line.trim(), {
      x: 38,
      y,
      size: 9,
      font: regular,
      color: gray,
    });
    y -= 15;
  });
  y -= 4;
  row("Pièces jointes", `${evidence.length} fichier(s) archivé(s)`);
  row(
    "Signature",
    signature
      ? `${signature.signerName} (${signature.signerRole}) · ${date(signature.signedAt)}`
      : "Signature non recueillie",
  );

  if (signature && y > 125) {
    const stored = await getBucket().get(signature.objectKey);
    if (stored) {
      try {
        const pngBytes = await new Response(stored.body).arrayBuffer();
        const image = await pdf.embedPng(pngBytes);
        const scale = Math.min(150 / image.width, 55 / image.height);
        page.drawImage(image, {
          x: 390,
          y: Math.max(85, y - 45),
          width: image.width * scale,
          height: image.height * scale,
        });
      } catch {
        /* Le rapport reste valide si l'image de signature est illisible. */
      }
    }
  }
  page.drawLine({
    start: { x: 38, y: 58 },
    end: { x: 557, y: 58 },
    thickness: 0.7,
    color: rgb(0.82, 0.84, 0.86),
  });
  page.drawText(
    "Ouakam, Dakar, Sénégal · +221 33 866 04 04 · +221 76 130 19 29 · exploit.engin@gmail.com",
    { x: 38, y: 40, size: 7.5, font: regular, color: gray },
  );
  const bytes = await pdf.save();
  const body = new Uint8Array(bytes.byteLength);
  body.set(bytes);
  return new Response(body, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="rapport-intervention-${intervention.id}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
