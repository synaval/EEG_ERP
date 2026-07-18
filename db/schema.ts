import { sql } from "drizzle-orm";
import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const companies = sqliteTable("companies", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull().unique(),
  tier: text("tier").notNull().default(""),
  category: text("category").notNull().default(""),
  industry: text("industry").notNull().default(""),
  website: text("website").notNull().default(""),
  address: text("address").notNull().default(""),
  country: text("country").notNull().default("Sénégal"),
  priority: text("priority").notNull().default("normal"),
  status: text("status").notNull().default("prospect"),
  recommendedOffer: text("recommended_offer").notNull().default(""),
  notes: text("notes").notNull().default(""),
  externalSource: text("external_source").notNull().default(""),
  externalKey: text("external_key").unique(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const clients = sqliteTable("clients", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").references(() => companies.id),
  name: text("name").notNull(),
  company: text("company").notNull().default(""),
  jobTitle: text("job_title").notNull().default(""),
  email: text("email").notNull().default(""),
  secondaryEmail: text("secondary_email").notNull().default(""),
  phone: text("phone").notNull().default(""),
  status: text("status").notNull().default("prospect"),
  externalSource: text("external_source").notNull().default(""),
  externalKey: text("external_key").unique(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const clientSites = sqliteTable("client_sites", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  primaryContactId: integer("primary_contact_id").references(() => clients.id),
  name: text("name").notNull(),
  address: text("address").notNull().default(""),
  city: text("city").notNull().default(""),
  country: text("country").notNull().default("Sénégal"),
  status: text("status").notNull().default("active"),
  externalKey: text("external_key").unique(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const deals = sqliteTable("deals", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  clientId: integer("client_id").notNull().references(() => clients.id),
  title: text("title").notNull(),
  stage: text("stage").notNull().default("qualification"),
  valueXof: integer("value_xof").notNull().default(0),
  nextAction: text("next_action").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const documents = sqliteTable("documents", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").references(() => companies.id),
  clientId: integer("client_id").notNull().references(() => clients.id),
  dealId: integer("deal_id").references(() => deals.id),
  kind: text("kind").notNull().default("quote"),
  number: text("number").notNull().unique(),
  title: text("title").notNull(),
  status: text("status").notNull().default("draft"),
  subtotalXof: integer("subtotal_xof").notNull().default(0),
  vatXof: integer("vat_xof").notNull().default(0),
  totalXof: integer("total_xof").notNull().default(0),
  depositPercent: integer("deposit_percent").notNull().default(50),
  dueDate: text("due_date").notNull().default(""),
  notes: text("notes").notNull().default(""),
  decidedAt: text("decided_at").notNull().default(""),
  rejectionReason: text("rejection_reason").notNull().default(""),
  paymentToken: text("payment_token").notNull().unique(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const documentLines = sqliteTable("document_lines", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  documentId: integer("document_id").notNull().references(() => documents.id),
  description: text("description").notNull(),
  quantity: integer("quantity").notNull().default(1),
  unit: text("unit").notNull().default("u"),
  unitPriceXof: integer("unit_price_xof").notNull().default(0),
  vatRate: integer("vat_rate").notNull().default(18),
  lineTotalXof: integer("line_total_xof").notNull().default(0),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const quoteDecisions = sqliteTable("quote_decisions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  documentId: integer("document_id").notNull().references(() => documents.id),
  decision: text("decision").notNull(),
  signerName: text("signer_name").notNull().default(""),
  signerEmail: text("signer_email").notNull().default(""),
  comment: text("comment").notNull().default(""),
  signatureObjectKey: text("signature_object_key").notNull().default(""),
  decidedAt: text("decided_at").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [uniqueIndex("quote_decisions_document_idx").on(table.documentId)]);

export const payments = sqliteTable("payments", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  documentId: integer("document_id").notNull().references(() => documents.id),
  amountXof: integer("amount_xof").notNull(),
  status: text("status").notNull().default("pending"),
  provider: text("provider").notNull().default("flutterwave"),
  reference: text("reference").notNull().unique(),
  providerTransactionId: text("provider_transaction_id").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const quoteRequests = sqliteTable("quote_requests", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  contactName: text("contact_name").notNull(),
  company: text("company").notNull().default(""),
  email: text("email").notNull().default(""),
  phone: text("phone").notNull(),
  service: text("service").notNull(),
  description: text("description").notNull(),
  siteLocation: text("site_location").notNull().default(""),
  budgetRange: text("budget_range").notNull().default(""),
  status: text("status").notNull().default("new"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const projects = sqliteTable("projects", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").references(() => companies.id),
  clientId: integer("client_id").notNull().references(() => clients.id),
  name: text("name").notNull(),
  status: text("status").notNull().default("planned"),
  progress: integer("progress").notNull().default(0),
  budgetXof: integer("budget_xof").notNull().default(0),
  costXof: integer("cost_xof").notNull().default(0),
  manager: text("manager").notNull().default(""),
  deadline: text("deadline").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const interventions = sqliteTable("interventions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").references(() => companies.id),
  clientId: integer("client_id").notNull().references(() => clients.id),
  siteId: integer("site_id").references(() => clientSites.id),
  projectId: integer("project_id").references(() => projects.id),
  assetId: integer("asset_id"),
  title: text("title").notNull(),
  interventionType: text("intervention_type").notNull().default("corrective"),
  status: text("status").notNull().default("planned"),
  priority: text("priority").notNull().default("normal"),
  technician: text("technician").notNull().default(""),
  scheduledAt: text("scheduled_at").notNull().default(""),
  site: text("site").notNull().default(""),
  report: text("report").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const interventionDocuments = sqliteTable("intervention_documents", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  interventionId: integer("intervention_id").notNull().references(() => interventions.id),
  documentId: integer("document_id").notNull().references(() => documents.id),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const maintenanceAssets = sqliteTable("maintenance_assets", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  clientId: integer("client_id").notNull().references(() => clients.id),
  name: text("name").notNull(),
  assetType: text("asset_type").notNull().default("equipment"),
  manufacturer: text("manufacturer").notNull().default(""),
  model: text("model").notNull().default(""),
  serialNumber: text("serial_number").notNull().default(""),
  location: text("location").notNull().default(""),
  maintenancePlan: text("maintenance_plan").notNull().default("preventive"),
  lastMaintenance: text("last_maintenance").notNull().default(""),
  nextMaintenance: text("next_maintenance").notNull().default(""),
  status: text("status").notNull().default("operational"),
  controlFamily: text("control_family").notNull().default("vgp_lifting"),
  controlFrequencyMonths: integer("control_frequency_months").notNull().default(12),
  lastControlAt: text("last_control_at").notNull().default(""),
  nextControlAt: text("next_control_at").notNull().default(""),
  complianceStatus: text("compliance_status").notNull().default("unknown"),
  qrToken: text("qr_token").unique(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const inspectionTemplates = sqliteTable("inspection_templates", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  code: text("code").notNull().unique(),
  category: text("category").notNull().default("vgp"),
  validityMonths: integer("validity_months").notNull().default(12),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const inspectionTemplateItems = sqliteTable("inspection_template_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  templateId: integer("template_id").notNull().references(() => inspectionTemplates.id),
  code: text("code").notNull(),
  section: text("section").notNull().default("Contrôles"),
  label: text("label").notNull(),
  description: text("description").notNull().default(""),
  critical: integer("critical", { mode: "boolean" }).notNull().default(false),
  required: integer("required", { mode: "boolean" }).notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const inspectionRuns = sqliteTable("inspection_runs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  interventionId: integer("intervention_id").notNull().references(() => interventions.id),
  assetId: integer("asset_id").notNull().references(() => maintenanceAssets.id),
  templateId: integer("template_id").notNull().references(() => inspectionTemplates.id),
  status: text("status").notNull().default("in_progress"),
  verdict: text("verdict").notNull().default("pending"),
  inspectorName: text("inspector_name").notNull().default(""),
  startedAt: text("started_at").notNull(),
  completedAt: text("completed_at").notNull().default(""),
  nextDueDate: text("next_due_date").notNull().default(""),
  reportHash: text("report_hash").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const inspectionResponses = sqliteTable("inspection_responses", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  runId: integer("run_id").notNull().references(() => inspectionRuns.id),
  itemId: integer("item_id").notNull().references(() => inspectionTemplateItems.id),
  result: text("result").notNull(),
  observation: text("observation").notNull().default(""),
  evidenceAttachmentId: integer("evidence_attachment_id"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [uniqueIndex("inspection_response_run_item_idx").on(table.runId, table.itemId)]);

export const auditEvents = sqliteTable("audit_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  entityType: text("entity_type").notNull(),
  entityId: integer("entity_id").notNull(),
  action: text("action").notNull(),
  actor: text("actor").notNull(),
  metadataJson: text("metadata_json").notNull().default("{}"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const inventoryItems = sqliteTable("inventory_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  sku: text("sku").notNull().unique(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  quantity: integer("quantity").notNull().default(0),
  minimumStock: integer("minimum_stock").notNull().default(0),
  unit: text("unit").notNull().default("unité"),
  location: text("location").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const serviceTickets = sqliteTable("service_tickets", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  clientId: integer("client_id").notNull().references(() => clients.id),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  priority: text("priority").notNull().default("normal"),
  status: text("status").notNull().default("open"),
  assignedTo: text("assigned_to").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const hseEvents = sqliteTable("hse_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  projectId: integer("project_id").references(() => projects.id),
  eventType: text("event_type").notNull().default("inspection"),
  title: text("title").notNull(),
  severity: text("severity").notNull().default("low"),
  status: text("status").notNull().default("open"),
  actionOwner: text("action_owner").notNull().default(""),
  dueDate: text("due_date").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const suppliers = sqliteTable("suppliers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  contactName: text("contact_name").notNull().default(""),
  email: text("email").notNull().default(""),
  phone: text("phone").notNull().default(""),
  taxId: text("tax_id").notNull().default(""),
  status: text("status").notNull().default("active"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const salesOrders = sqliteTable("sales_orders", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  clientId: integer("client_id").notNull().references(() => clients.id),
  dealId: integer("deal_id").references(() => deals.id),
  number: text("number").notNull().unique(),
  title: text("title").notNull(),
  status: text("status").notNull().default("draft"),
  totalXof: integer("total_xof").notNull().default(0),
  deliveryDate: text("delivery_date").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const purchaseOrders = sqliteTable("purchase_orders", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  supplierId: integer("supplier_id").notNull().references(() => suppliers.id),
  projectId: integer("project_id").references(() => projects.id),
  number: text("number").notNull().unique(),
  title: text("title").notNull(),
  status: text("status").notNull().default("draft"),
  totalXof: integer("total_xof").notNull().default(0),
  expectedDate: text("expected_date").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const projectTasks = sqliteTable("project_tasks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  projectId: integer("project_id").notNull().references(() => projects.id),
  title: text("title").notNull(),
  status: text("status").notNull().default("todo"),
  assignee: text("assignee").notNull().default(""),
  plannedHours: integer("planned_hours").notNull().default(0),
  loggedHours: integer("logged_hours").notNull().default(0),
  dueDate: text("due_date").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const employees = sqliteTable("employees", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  employeeNumber: text("employee_number").notNull().unique(),
  fullName: text("full_name").notNull(),
  jobTitle: text("job_title").notNull().default(""),
  department: text("department").notNull().default(""),
  email: text("email").notNull().default(""),
  phone: text("phone").notNull().default(""),
  qualification: text("qualification").notNull().default(""),
  status: text("status").notNull().default("active"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const leaveRequests = sqliteTable("leave_requests", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  employeeId: integer("employee_id").notNull().references(() => employees.id),
  leaveType: text("leave_type").notNull().default("annual"),
  startDate: text("start_date").notNull(),
  endDate: text("end_date").notNull(),
  status: text("status").notNull().default("pending"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const timeEntries = sqliteTable("time_entries", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  employeeId: integer("employee_id").notNull().references(() => employees.id),
  projectId: integer("project_id").references(() => projects.id),
  interventionId: integer("intervention_id").references(() => interventions.id),
  workDate: text("work_date").notNull(),
  hours: integer("hours").notNull().default(0),
  description: text("description").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const qualityRecords = sqliteTable("quality_records", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  projectId: integer("project_id").references(() => projects.id),
  recordType: text("record_type").notNull().default("inspection"),
  title: text("title").notNull(),
  severity: text("severity").notNull().default("low"),
  status: text("status").notNull().default("open"),
  owner: text("owner").notNull().default(""),
  dueDate: text("due_date").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const fleetVehicles = sqliteTable("fleet_vehicles", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  registration: text("registration").notNull().unique(),
  makeModel: text("make_model").notNull(),
  vehicleType: text("vehicle_type").notNull().default("utility"),
  status: text("status").notNull().default("available"),
  driver: text("driver").notNull().default(""),
  nextService: text("next_service").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const expenseEntries = sqliteTable("expense_entries", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  projectId: integer("project_id").references(() => projects.id),
  supplierId: integer("supplier_id").references(() => suppliers.id),
  category: text("category").notNull(),
  label: text("label").notNull(),
  amountXof: integer("amount_xof").notNull().default(0),
  expenseDate: text("expense_date").notNull(),
  status: text("status").notNull().default("pending"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const workOrders = sqliteTable("work_orders", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  projectId: integer("project_id").references(() => projects.id),
  reference: text("reference").notNull().unique(),
  title: text("title").notNull(),
  status: text("status").notNull().default("planned"),
  progress: integer("progress").notNull().default(0),
  plannedStart: text("planned_start").notNull().default(""),
  plannedEnd: text("planned_end").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const attachments = sqliteTable("attachments", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  entityType: text("entity_type").notNull(),
  entityId: integer("entity_id").notNull(),
  filename: text("filename").notNull(),
  objectKey: text("object_key").notNull().unique(),
  contentType: text("content_type").notNull().default("application/octet-stream"),
  size: integer("size").notNull().default(0),
  uploadedBy: text("uploaded_by").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const signatures = sqliteTable("signatures", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  entityType: text("entity_type").notNull(),
  entityId: integer("entity_id").notNull(),
  signerName: text("signer_name").notNull(),
  signerRole: text("signer_role").notNull().default("client"),
  objectKey: text("object_key").notNull().unique(),
  latitude: text("latitude").notNull().default(""),
  longitude: text("longitude").notNull().default(""),
  signedAt: text("signed_at").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const locationEvents = sqliteTable("location_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  interventionId: integer("intervention_id").notNull().references(() => interventions.id),
  employeeId: integer("employee_id").references(() => employees.id),
  eventType: text("event_type").notNull().default("arrival"),
  latitude: text("latitude").notNull(),
  longitude: text("longitude").notNull(),
  accuracy: integer("accuracy").notNull().default(0),
  note: text("note").notNull().default(""),
  capturedAt: text("captured_at").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const notifications = sqliteTable("notifications", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userEmail: text("user_email").notNull(),
  title: text("title").notNull(),
  message: text("message").notNull(),
  type: text("type").notNull().default("info"),
  entityType: text("entity_type").notNull().default(""),
  entityId: integer("entity_id"),
  isRead: integer("is_read", { mode: "boolean" }).notNull().default(false),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const ledgerAccounts = sqliteTable("ledger_accounts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  accountType: text("account_type").notNull(),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const journalEntries = sqliteTable("journal_entries", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  number: text("number").notNull().unique(),
  entryDate: text("entry_date").notNull(),
  label: text("label").notNull(),
  reference: text("reference").notNull().default(""),
  status: text("status").notNull().default("draft"),
  createdBy: text("created_by").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const journalLines = sqliteTable("journal_lines", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  entryId: integer("entry_id").notNull().references(() => journalEntries.id),
  accountId: integer("account_id").notNull().references(() => ledgerAccounts.id),
  projectId: integer("project_id").references(() => projects.id),
  clientId: integer("client_id").references(() => clients.id),
  supplierId: integer("supplier_id").references(() => suppliers.id),
  debitXof: integer("debit_xof").notNull().default(0),
  creditXof: integer("credit_xof").notNull().default(0),
  memo: text("memo").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const aiConversations = sqliteTable("ai_conversations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userEmail: text("user_email").notNull(),
  title: text("title").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const aiMessages = sqliteTable("ai_messages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  conversationId: integer("conversation_id").notNull().references(() => aiConversations.id),
  role: text("role").notNull(),
  content: text("content").notNull(),
  model: text("model").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const syncConnectors = sqliteTable("sync_connectors", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull().unique(),
  resourceGroup: text("resource_group").notNull(),
  description: text("description").notNull().default(""),
  schedule: text("schedule").notNull().default("manual"),
  status: text("status").notNull().default("ready"),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
  incremental: integer("incremental", { mode: "boolean" }).notNull().default(true),
  lastCursor: text("last_cursor").notNull().default("{}"),
  lastStartedAt: text("last_started_at").notNull().default(""),
  lastCompletedAt: text("last_completed_at").notNull().default(""),
  lastError: text("last_error").notNull().default(""),
  recordsProcessed: integer("records_processed").notNull().default(0),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const syncRuns = sqliteTable("sync_runs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  connectorId: integer("connector_id").notNull().references(() => syncConnectors.id),
  mode: text("mode").notNull().default("incremental"),
  status: text("status").notNull().default("running"),
  startedAt: text("started_at").notNull(),
  completedAt: text("completed_at").notNull().default(""),
  recordsRead: integer("records_read").notNull().default(0),
  recordsWritten: integer("records_written").notNull().default(0),
  cursor: text("cursor").notNull().default("{}"),
  message: text("message").notNull().default(""),
  triggeredBy: text("triggered_by").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const exportJobs = sqliteTable("export_jobs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  resource: text("resource").notNull(),
  format: text("format").notNull().default("csv"),
  status: text("status").notNull().default("completed"),
  recordCount: integer("record_count").notNull().default(0),
  filename: text("filename").notNull(),
  requestedBy: text("requested_by").notNull(),
  completedAt: text("completed_at").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});
