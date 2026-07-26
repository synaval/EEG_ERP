import { and, eq } from "drizzle-orm";
import { getDb } from "../../../../db";
import {
  auditEvents,
  clientSites,
  clients,
  companies,
  deals,
  documentLines,
  documents,
  interventionDocuments,
  interventions,
  notifications,
  quoteDecisions,
} from "../../../../db/schema";
import { getBucket } from "../../../../lib/storage";

const safe = (value: unknown, max = 500) =>
  String(value || "")
    .trim()
    .slice(0, max);

function decodePng(dataUrl: string) {
  const match = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) return null;
  const binary = atob(match[1]);
  if (binary.length > 2 * 1024 * 1024) return null;
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1)
    bytes[index] = binary.charCodeAt(index);
  return bytes;
}

async function findQuote(token: string) {
  const db = getDb();
  const [document] = await db
    .select()
    .from(documents)
    .where(and(eq(documents.paymentToken, token), eq(documents.kind, "quote")))
    .limit(1);
  if (!document) return null;
  const [[client], companyRows, lines, decisions] = await Promise.all([
    db.select().from(clients).where(eq(clients.id, document.clientId)).limit(1),
    document.companyId
      ? db
          .select()
          .from(companies)
          .where(eq(companies.id, document.companyId))
          .limit(1)
      : Promise.resolve([]),
    db
      .select()
      .from(documentLines)
      .where(eq(documentLines.documentId, document.id))
      .orderBy(documentLines.sortOrder),
    db
      .select()
      .from(quoteDecisions)
      .where(eq(quoteDecisions.documentId, document.id))
      .limit(1),
  ]);
  return {
    document,
    client,
    company: companyRows[0] || null,
    lines,
    decision: decisions[0] || null,
  };
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const quote = await findQuote(safe(token, 80));
  if (!quote)
    return Response.json({ error: "Devis introuvable" }, { status: 404 });
  const lines = quote.lines.length
    ? quote.lines
    : [
        {
          id: 0,
          documentId: quote.document.id,
          description: quote.document.title,
          quantity: 1,
          unit: "forfait",
          unitPriceXof: quote.document.subtotalXof || quote.document.totalXof,
          vatRate: 0,
          lineTotalXof: quote.document.subtotalXof || quote.document.totalXof,
          sortOrder: 0,
          createdAt: quote.document.createdAt,
        },
      ];
  return Response.json({
    quote: {
      id: quote.document.id,
      number: quote.document.number,
      title: quote.document.title,
      status: quote.document.status,
      subtotalXof: quote.document.subtotalXof,
      vatXof: quote.document.vatXof,
      totalXof: quote.document.totalXof,
      depositPercent: quote.document.depositPercent,
      dueDate: quote.document.dueDate,
      notes: quote.document.notes,
      createdAt: quote.document.createdAt,
      clientName: quote.client?.name || "Client",
      companyName: quote.company?.name || quote.client?.company || "",
      companyAddress: quote.company?.address || "",
      lines,
      decision: quote.decision
        ? {
            decision: quote.decision.decision,
            decidedAt: quote.decision.decidedAt,
            signerName: quote.decision.signerName,
            comment: quote.decision.comment,
          }
        : null,
    },
  });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const body = (await request.json()) as Record<string, unknown>;
  const decision =
    body.decision === "accepted"
      ? "accepted"
      : body.decision === "refused"
        ? "refused"
        : "";
  const signerName = safe(body.signerName, 160);
  const signerEmail = safe(body.signerEmail, 180);
  const comment = safe(body.comment, 1500);
  if (!decision)
    return Response.json({ error: "Décision invalide" }, { status: 400 });
  if (decision === "accepted" && !signerName)
    return Response.json(
      { error: "Le nom du signataire est obligatoire" },
      { status: 400 },
    );
  if (decision === "refused" && !comment)
    return Response.json(
      { error: "Merci d’indiquer le motif du refus" },
      { status: 400 },
    );
  const quote = await findQuote(safe(token, 80));
  if (!quote)
    return Response.json({ error: "Devis introuvable" }, { status: 404 });
  if (
    quote.decision ||
    ["accepted", "refused", "cancelled", "paid"].includes(quote.document.status)
  )
    return Response.json(
      { error: "Une décision définitive a déjà été enregistrée" },
      { status: 409 },
    );

  let signatureObjectKey = "";
  if (decision === "accepted") {
    const png = decodePng(safe(body.signatureDataUrl, 3_000_000));
    if (!png)
      return Response.json(
        { error: "La signature est obligatoire" },
        { status: 400 },
      );
    signatureObjectKey = `signatures/quote/${quote.document.id}/${crypto.randomUUID()}.png`;
    await getBucket().put(signatureObjectKey, png, {
      httpMetadata: { contentType: "image/png" },
      customMetadata: { signerName },
    });
  }

  const db = getDb();
  const decidedAt = new Date().toISOString();
  const [record] = await db
    .insert(quoteDecisions)
    .values({
      documentId: quote.document.id,
      decision,
      signerName,
      signerEmail,
      comment,
      signatureObjectKey,
      decidedAt,
    })
    .returning();
  await db
    .update(documents)
    .set({
      status: decision,
      decidedAt,
      rejectionReason: decision === "refused" ? comment : "",
    })
    .where(eq(documents.id, quote.document.id));
  if (quote.document.dealId)
    await db
      .update(deals)
      .set({
        stage: decision === "accepted" ? "won" : "lost",
        nextAction:
          decision === "accepted"
            ? `Planifier l'exécution du devis ${quote.document.number}`
            : `Analyser le refus du devis ${quote.document.number}`,
      })
      .where(eq(deals.id, quote.document.dealId));

  let interventionId: number | null = null;
  if (decision === "accepted") {
    const [site] = quote.document.companyId
      ? await db
          .select()
          .from(clientSites)
          .where(eq(clientSites.companyId, quote.document.companyId))
          .limit(1)
      : [];
    const [intervention] = await db
      .insert(interventions)
      .values({
        companyId: quote.document.companyId,
        clientId: quote.document.clientId,
        siteId: site?.id || null,
        title: `Intervention · ${quote.document.title}`,
        interventionType: /vgp|contr[oô]le/i.test(quote.document.title)
          ? "vgp"
          : "planned_service",
        status: "planned",
        priority: "normal",
        site: site
          ? [site.name, site.address, site.city].filter(Boolean).join(" · ")
          : quote.company?.address || "",
        report: `Intervention créée automatiquement après acceptation du devis ${quote.document.number}.`,
      })
      .returning();
    interventionId = intervention.id;
    await db.insert(interventionDocuments).values({
      interventionId: intervention.id,
      documentId: quote.document.id,
    });
  }
  await db.insert(auditEvents).values({
    entityType: "document",
    entityId: quote.document.id,
    action: `client_${decision}`,
    actor: signerEmail || signerName || "client_portal",
    metadataJson: JSON.stringify({ interventionId, decisionId: record.id }),
  });
  await db.insert(notifications).values({
    companyId: quote.document.companyId || quote.company?.id || null,
    userEmail: "exploit.engin@gmail.com",
    title: decision === "accepted" ? "Devis accepté" : "Devis refusé",
    message: `${quote.document.number} · ${quote.document.title}${interventionId ? ` · intervention #${interventionId} créée` : ""}`,
    type: decision === "accepted" ? "success" : "warning",
    entityType: "document",
    entityId: quote.document.id,
  });
  return Response.json({ ok: true, decision, interventionId });
}
