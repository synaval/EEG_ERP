import { env } from "cloudflare:workers";
import { and, desc, eq, isNull } from "drizzle-orm";
import { getDb } from "../../../../db";
import { aiConversations, aiMessages, clients, deals, documents, expenseEntries, hseEvents, interventions, inventoryItems, payments, projects, serviceTickets } from "../../../../db/schema";
import { getErpSession, resolveTenantScope } from "../../../crm/auth";

type OpenAIResponse = { output?: Array<{ content?: Array<{ type?: string; text?: string }> }>; error?: { message?: string } };

const runtime = () => env as unknown as Record<string, string | undefined>;
const outputText = (response: OpenAIResponse) => response.output?.flatMap(item => item.content || []).find(item => item.type === "output_text")?.text?.trim() || "";

export async function GET(request: Request) {
  const session = await getErpSession();
  const user = session?.user;
  if (!session || !user) return Response.json({ error: "Accès refusé" }, { status: 403 });
  const url = new URL(request.url);
  const conversationId = Number(url.searchParams.get("conversationId"));
  const scope = resolveTenantScope(
    session,
    Number(url.searchParams.get("tenantId")) || null,
  );
  if (!scope.valid)
    return Response.json({ error: "Tenant hors de votre périmètre" }, { status: 403 });
  const db = getDb();
  const conversations = await db
    .select()
    .from(aiConversations)
    .where(
      and(
        eq(aiConversations.userEmail, user.email.toLowerCase()),
        scope.activeCompanyId
          ? eq(aiConversations.companyId, scope.activeCompanyId)
          : isNull(aiConversations.companyId),
      ),
    )
    .orderBy(desc(aiConversations.id))
    .limit(20);
  const visibleConversation = conversations.some(
    (conversation) => conversation.id === conversationId,
  );
  const messages =
    conversationId && visibleConversation
      ? await db
          .select()
          .from(aiMessages)
          .where(eq(aiMessages.conversationId, conversationId))
          .orderBy(aiMessages.id)
      : [];
  return Response.json({ ready: Boolean(runtime().OPENAI_API_KEY), model: runtime().OPENAI_MODEL || "gpt-5.6", conversations, messages });
}

export async function POST(request: Request) {
  const session = await getErpSession();
  const user = session?.user;
  if (!session || !user) return Response.json({ error: "Accès refusé" }, { status: 403 });
  const body = await request.json() as {
    message?: string;
    conversationId?: number;
    tenantScopeId?: number;
  };
  const scope = resolveTenantScope(
    session,
    Number(body.tenantScopeId) || null,
  );
  if (!scope.valid)
    return Response.json({ error: "Tenant hors de votre périmètre" }, { status: 403 });
  const message = String(body.message || "").trim().slice(0, 4000);
  if (!message) return Response.json({ error: "Votre question est vide" }, { status: 400 });
  const apiKey = runtime().OPENAI_API_KEY;
  if (!apiKey) return Response.json({ error: "Assistant EEG en attente d’activation : ajoutez OPENAI_API_KEY dans l’environnement du site.", setupRequired: true }, { status: 503 });
  const db = getDb();
  let conversationId = Number(body.conversationId) || 0;
  if (conversationId) {
    const [owned] = await db
      .select()
      .from(aiConversations)
      .where(
        and(
          eq(aiConversations.id, conversationId),
          eq(aiConversations.userEmail, user.email.toLowerCase()),
          scope.activeCompanyId
            ? eq(aiConversations.companyId, scope.activeCompanyId)
            : isNull(aiConversations.companyId),
        ),
      )
      .limit(1);
    if (!owned) conversationId = 0;
  }
  if (!conversationId) {
    const [conversation] = await db.insert(aiConversations).values({
      companyId: scope.activeCompanyId,
      userEmail: user.email.toLowerCase(),
      title: message.slice(0, 80),
    }).returning();
    conversationId = conversation.id;
  }
  let [projectRows, interventionRows, dealRows, docRows, paymentRows, expenseRows, stockRows, hseRows, ticketRows, clientRows] = await Promise.all([
    db.select().from(projects), db.select().from(interventions), db.select().from(deals), db.select().from(documents), db.select().from(payments), db.select().from(expenseEntries), db.select().from(inventoryItems), db.select().from(hseEvents), db.select().from(serviceTickets), db.select().from(clients),
  ]);
  if (scope.activeCompanyId) {
    const companyIds = new Set([scope.activeCompanyId]);
    clientRows = clientRows.filter((row) => row.companyId && companyIds.has(row.companyId));
    const clientIds = new Set(clientRows.map((row) => row.id));
    projectRows = projectRows.filter((row) => row.companyId && companyIds.has(row.companyId));
    const projectIds = new Set(projectRows.map((row) => row.id));
    interventionRows = interventionRows.filter((row) => row.companyId && companyIds.has(row.companyId));
    dealRows = dealRows.filter((row) => clientIds.has(row.clientId));
    docRows = docRows.filter((row) => (row.companyId && companyIds.has(row.companyId)) || clientIds.has(row.clientId));
    const documentIds = new Set(docRows.map((row) => row.id));
    paymentRows = paymentRows.filter((row) => documentIds.has(row.documentId));
    expenseRows = expenseRows.filter((row) => row.projectId && projectIds.has(row.projectId));
    hseRows = hseRows.filter((row) => row.projectId && projectIds.has(row.projectId));
    ticketRows = ticketRows.filter((row) => clientIds.has(row.clientId));
    stockRows = [];
  }
  const context = {
    projects: { total: projectRows.length, active: projectRows.filter(row => row.status !== "completed").length, late: projectRows.filter(row => row.deadline && row.deadline < new Date().toISOString().slice(0, 10) && row.status !== "completed").length },
    interventions: { open: interventionRows.filter(row => !["completed", "cancelled"].includes(row.status)).length, critical: interventionRows.filter(row => row.priority === "critical").length },
    commercial: { pipelineXof: dealRows.reduce((sum, row) => sum + row.valueXof, 0), quotes: docRows.filter(row => row.kind === "quote").length, invoicesXof: docRows.filter(row => row.kind === "invoice").reduce((sum, row) => sum + row.totalXof, 0) },
    finance: { paidXof: paymentRows.filter(row => row.status === "paid").reduce((sum, row) => sum + row.amountXof, 0), expensesXof: expenseRows.reduce((sum, row) => sum + row.amountXof, 0) },
    alerts: { lowStock: stockRows.filter(row => row.quantity <= row.minimumStock).length, hseOpen: hseRows.filter(row => row.status !== "closed").length, ticketsOpen: ticketRows.filter(row => !["resolved", "closed"].includes(row.status)).length },
  };
  const history = await db.select().from(aiMessages).where(eq(aiMessages.conversationId, conversationId)).orderBy(desc(aiMessages.id)).limit(8);
  const model = runtime().OPENAI_MODEL || "gpt-5.6";
  const response = await fetch("https://api.openai.com/v1/responses", { method: "POST", headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" }, body: JSON.stringify({
    model,
    instructions: "Tu es EEG AI, assistant opérationnel interne d'Exploit Engineering Group à Dakar. Réponds en français, de façon concise et exploitable. Base-toi uniquement sur les indicateurs fournis et les messages. Signale clairement toute donnée manquante. Ne prétends jamais qu'une estimation est un devis contractuel, ni qu'un conseil HSE remplace une validation humaine qualifiée.",
    input: [
      ...history.reverse().map(item => ({ role: item.role === "assistant" ? "assistant" : "user", content: [{ type: item.role === "assistant" ? "output_text" : "input_text", text: item.content }] })),
      { role: "user", content: [{ type: "input_text", text: `Indicateurs ERP EEG actuels : ${JSON.stringify(context)}\n\nQuestion : ${message}` }] },
    ],
    max_output_tokens: 1000,
  }) });
  const result = await response.json() as OpenAIResponse;
  const answer = outputText(result);
  if (!response.ok || !answer) return Response.json({ error: result.error?.message || "L’assistant EEG n’a pas pu répondre" }, { status: 502 });
  await db.insert(aiMessages).values([{ conversationId, role: "user", content: message, model }, { conversationId, role: "assistant", content: answer, model }]);
  return Response.json({ conversationId, answer, model });
}
