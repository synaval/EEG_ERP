import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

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
  tradeName: text("trade_name").notNull().default(""),
  legalForm: text("legal_form").notNull().default(""),
  registrationNumber: text("registration_number").notNull().default(""),
  taxId: text("tax_id").notNull().default(""),
  vatNumber: text("vat_number").notNull().default(""),
  email: text("email").notNull().default(""),
  phone: text("phone").notNull().default(""),
  mobile: text("mobile").notNull().default(""),
  postalCode: text("postal_code").notNull().default(""),
  city: text("city").notNull().default(""),
  region: text("region").notNull().default(""),
  addressComplement: text("address_complement").notNull().default(""),
  billingAddress: text("billing_address").notNull().default(""),
  bankName: text("bank_name").notNull().default(""),
  bankAccount: text("bank_account").notNull().default(""),
  iban: text("iban").notNull().default(""),
  bicSwift: text("bic_swift").notNull().default(""),
  capitalXof: integer("capital_xof").notNull().default(0),
  employeeCount: integer("employee_count").notNull().default(0),
  managementSystemType: text("management_system_type").notNull().default(""),
  certificationScope: text("certification_scope").notNull().default(""),
  logoObjectKey: text("logo_object_key").notNull().default(""),
  logoContentType: text("logo_content_type").notNull().default(""),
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
  siteCode: text("site_code").notNull().default(""),
  siteType: text("site_type").notNull().default("operational"),
  phone: text("phone").notNull().default(""),
  email: text("email").notNull().default(""),
  managerName: text("manager_name").notNull().default(""),
  latitude: text("latitude").notNull().default(""),
  longitude: text("longitude").notNull().default(""),
  timezone: text("timezone").notNull().default("Africa/Dakar"),
  notes: text("notes").notNull().default(""),
  status: text("status").notNull().default("active"),
  externalKey: text("external_key").unique(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const companyDepartments = sqliteTable("company_departments", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  parentId: integer("parent_id"),
  siteId: integer("site_id").references(() => clientSites.id),
  code: text("code").notNull().default(""),
  name: text("name").notNull(),
  departmentType: text("department_type").notNull().default("department"),
  managerName: text("manager_name").notNull().default(""),
  managerEmail: text("manager_email").notNull().default(""),
  description: text("description").notNull().default(""),
  status: text("status").notNull().default("active"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [uniqueIndex("company_departments_company_code_idx").on(table.companyId, table.code)]);

export const managementProcesses = sqliteTable("management_processes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  departmentId: integer("department_id").references(() => companyDepartments.id),
  code: text("code").notNull(),
  name: text("name").notNull(),
  processType: text("process_type").notNull().default("core"),
  ownerName: text("owner_name").notNull().default(""),
  purpose: text("purpose").notNull().default(""),
  inputs: text("inputs").notNull().default(""),
  outputs: text("outputs").notNull().default(""),
  kpis: text("kpis").notNull().default(""),
  risks: text("risks").notNull().default(""),
  interactions: text("interactions").notNull().default(""),
  status: text("status").notNull().default("active"),
  version: text("version").notNull().default("1.0"),
  reviewDate: text("review_date").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [uniqueIndex("management_processes_company_code_idx").on(table.companyId, table.code)]);

export const processLinks = sqliteTable("process_links", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  fromProcessId: integer("from_process_id").notNull().references(() => managementProcesses.id),
  toProcessId: integer("to_process_id").notNull().references(() => managementProcesses.id),
  relationship: text("relationship").notNull().default("feeds"),
  label: text("label").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [uniqueIndex("process_links_pair_idx").on(table.fromProcessId, table.toProcessId)]);

export const companyRoles = sqliteTable("company_roles", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  code: text("code").notNull(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  isSystem: integer("is_system", { mode: "boolean" }).notNull().default(false),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [uniqueIndex("company_roles_company_code_idx").on(table.companyId, table.code)]);

export const rolePermissions = sqliteTable("role_permissions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  roleId: integer("role_id").notNull().references(() => companyRoles.id),
  permissionKey: text("permission_key").notNull(),
  allowed: integer("allowed", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [uniqueIndex("role_permissions_role_key_idx").on(table.roleId, table.permissionKey)]);

export const companyMemberships = sqliteTable("company_memberships", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  email: text("email").notNull(),
  displayName: text("display_name").notNull().default(""),
  jobTitle: text("job_title").notNull().default(""),
  roleId: integer("role_id").notNull().references(() => companyRoles.id),
  siteId: integer("site_id").references(() => clientSites.id),
  departmentId: integer("department_id").references(() => companyDepartments.id),
  status: text("status").notNull().default("invited"),
  invitedBy: text("invited_by").notNull().default(""),
  invitedAt: text("invited_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  acceptedAt: text("accepted_at").notNull().default(""),
  lastAccessAt: text("last_access_at").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [uniqueIndex("company_memberships_company_email_idx").on(table.companyId, table.email)]);

export const companyInvitations = sqliteTable("company_invitations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  email: text("email").notNull(),
  roleId: integer("role_id").notNull().references(() => companyRoles.id),
  siteId: integer("site_id").references(() => clientSites.id),
  departmentId: integer("department_id").references(() => companyDepartments.id),
  token: text("token").notNull().unique(),
  status: text("status").notNull().default("pending"),
  expiresAt: text("expires_at").notNull(),
  invitedBy: text("invited_by").notNull(),
  acceptedAt: text("accepted_at").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const companyAgentCodes = sqliteTable("company_agent_codes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  label: text("label").notNull(),
  agentRole: text("agent_role").notNull().default("technician"),
  secretHash: text("secret_hash").notNull(),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  expiresAt: text("expires_at").notNull().default(""),
  lastUsedAt: text("last_used_at").notNull().default(""),
  createdBy: text("created_by").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index("company_agent_codes_company_active_idx").on(table.companyId, table.active),
]);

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
  sourceDocumentId: integer("source_document_id"),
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
}, (table) => [uniqueIndex("documents_source_document_idx").on(table.sourceDocumentId)]);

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
  controlDueAt: text("control_due_at").notNull().default(""),
  autoScheduled: integer("auto_scheduled", { mode: "boolean" }).notNull().default(false),
  scheduleOrigin: text("schedule_origin").notNull().default("manual"),
  recurrenceKey: text("recurrence_key").unique(),
  sourceInspectionRunId: integer("source_inspection_run_id"),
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
  companyId: integer("company_id").references(() => companies.id),
  siteId: integer("site_id").references(() => clientSites.id),
  assetTypeId: integer("asset_type_id"),
  parentAssetId: integer("parent_asset_id"),
  uniqueCode: text("unique_code").notNull().default(""),
  name: text("name").notNull(),
  assetType: text("asset_type").notNull().default("equipment"),
  manufacturer: text("manufacturer").notNull().default(""),
  model: text("model").notNull().default(""),
  serialNumber: text("serial_number").notNull().default(""),
  location: text("location").notNull().default(""),
  functionalLocation: text("functional_location").notNull().default(""),
  criticality: text("criticality").notNull().default("medium"),
  description: text("description").notNull().default(""),
  supplierName: text("supplier_name").notNull().default(""),
  acquisitionDate: text("acquisition_date").notNull().default(""),
  commissioningDate: text("commissioning_date").notNull().default(""),
  warrantyExpiresAt: text("warranty_expires_at").notNull().default(""),
  purchasePriceXof: integer("purchase_price_xof").notNull().default(0),
  attributesJson: text("attributes_json").notNull().default("{}"),
  latitude: text("latitude").notNull().default(""),
  longitude: text("longitude").notNull().default(""),
  maintenancePlan: text("maintenance_plan").notNull().default("preventive"),
  lastMaintenance: text("last_maintenance").notNull().default(""),
  nextMaintenance: text("next_maintenance").notNull().default(""),
  status: text("status").notNull().default("operational"),
  controlFamily: text("control_family").notNull().default("vgp_lifting"),
  controlFrequencyMonths: integer("control_frequency_months").notNull().default(12),
  regulatoryRequired: integer("regulatory_required", { mode: "boolean" }).notNull().default(false),
  autoReschedule: integer("auto_reschedule", { mode: "boolean" }).notNull().default(true),
  reminderDaysBefore: integer("reminder_days_before").notNull().default(30),
  lastControlAt: text("last_control_at").notNull().default(""),
  nextControlAt: text("next_control_at").notNull().default(""),
  complianceStatus: text("compliance_status").notNull().default("unknown"),
  qrToken: text("qr_token").unique(),
  rfidTag: text("rfid_tag").unique(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [uniqueIndex("maintenance_assets_unique_code_idx").on(table.companyId, table.uniqueCode)]);

export const assetTypes = sqliteTable("asset_types", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  code: text("code").notNull(),
  name: text("name").notNull(),
  icon: text("icon").notNull().default("equipment"),
  description: text("description").notNull().default(""),
  fieldsJson: text("fields_json").notNull().default("[]"),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [uniqueIndex("asset_types_company_code_idx").on(table.companyId, table.code)]);

export const assetTypeTemplateLinks = sqliteTable("asset_type_template_links", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  assetTypeId: integer("asset_type_id").notNull().references(() => assetTypes.id),
  templateId: integer("template_id").notNull().references(() => inspectionTemplates.id),
  required: integer("required", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [uniqueIndex("asset_type_template_pair_idx").on(table.assetTypeId, table.templateId)]);

export const assetActions = sqliteTable("asset_actions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  assetId: integer("asset_id").notNull().references(() => maintenanceAssets.id),
  actionType: text("action_type").notNull().default("maintenance"),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  status: text("status").notNull().default("open"),
  priority: text("priority").notNull().default("normal"),
  assignedTo: text("assigned_to").notNull().default(""),
  dueDate: text("due_date").notNull().default(""),
  completedAt: text("completed_at").notNull().default(""),
  sourceType: text("source_type").notNull().default("manual"),
  sourceId: integer("source_id"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const assetObservations = sqliteTable("asset_observations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  assetId: integer("asset_id").notNull().references(() => maintenanceAssets.id),
  category: text("category").notNull().default("maintenance"),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  severity: text("severity").notNull().default("medium"),
  status: text("status").notNull().default("open"),
  reportedBy: text("reported_by").notNull(),
  resolution: text("resolution").notNull().default(""),
  resolvedAt: text("resolved_at").notNull().default(""),
  offlineId: text("offline_id").unique(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const assetMaintenancePlans = sqliteTable("asset_maintenance_plans", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  assetId: integer("asset_id").notNull().references(() => maintenanceAssets.id),
  name: text("name").notNull(),
  triggerType: text("trigger_type").notNull().default("time"),
  intervalValue: integer("interval_value").notNull().default(12),
  intervalUnit: text("interval_unit").notNull().default("months"),
  lastReading: integer("last_reading").notNull().default(0),
  nextDueValue: integer("next_due_value").notNull().default(0),
  nextDueDate: text("next_due_date").notNull().default(""),
  templateId: integer("template_id").references(() => inspectionTemplates.id),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const assetUsageReadings = sqliteTable("asset_usage_readings", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  assetId: integer("asset_id").notNull().references(() => maintenanceAssets.id),
  readingType: text("reading_type").notNull().default("runtime"),
  value: integer("value").notNull().default(0),
  unit: text("unit").notNull().default("heures"),
  source: text("source").notNull().default("manual"),
  note: text("note").notNull().default(""),
  capturedAt: text("captured_at").notNull(),
  recordedBy: text("recorded_by").notNull(),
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

export const offlineOperationReceipts = sqliteTable("offline_operation_receipts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  offlineId: text("offline_id").notNull().unique(),
  companyId: integer("company_id").references(() => companies.id),
  userEmail: text("user_email").notNull(),
  action: text("action").notNull(),
  responseJson: text("response_json").notNull(),
  responseStatus: integer("response_status").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const inventoryItems = sqliteTable(
  "inventory_items",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    companyId: integer("company_id").references(() => companies.id),
    sku: text("sku").notNull(),
    name: text("name").notNull(),
    category: text("category").notNull(),
    quantity: integer("quantity").notNull().default(0),
    minimumStock: integer("minimum_stock").notNull().default(0),
    unit: text("unit").notNull().default("unité"),
    location: text("location").notNull().default(""),
    unitCostXof: integer("unit_cost_xof").notNull().default(0),
    reservedQuantity: integer("reserved_quantity").notNull().default(0),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    uniqueIndex("inventory_items_company_sku_idx").on(
      table.companyId,
      table.sku,
    ),
  ],
);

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

export const hseZones = sqliteTable("hse_zones", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  siteId: integer("site_id").notNull().references(() => clientSites.id),
  parentId: integer("parent_id"),
  code: text("code").notNull(),
  name: text("name").notNull(),
  zoneType: text("zone_type").notNull().default("operational"),
  status: text("status").notNull().default("active"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [uniqueIndex("hse_zones_company_code_idx").on(table.companyId, table.code)]);

export const hseActivities = sqliteTable("hse_activities", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  processId: integer("process_id").references(() => managementProcesses.id),
  departmentId: integer("department_id").references(() => companyDepartments.id),
  zoneId: integer("zone_id").references(() => hseZones.id),
  code: text("code").notNull(),
  name: text("name").notNull(),
  phase: text("phase").notNull().default("operations"),
  description: text("description").notNull().default(""),
  status: text("status").notNull().default("active"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [uniqueIndex("hse_activities_company_code_idx").on(table.companyId, table.code)]);

export const criticalRisks = sqliteTable("critical_risks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  siteId: integer("site_id").references(() => clientSites.id),
  zoneId: integer("zone_id").references(() => hseZones.id),
  activityId: integer("activity_id").references(() => hseActivities.id),
  code: text("code").notNull(),
  name: text("name").notNull(),
  fatalHazard: text("fatal_hazard").notNull(),
  scenario: text("scenario").notNull(),
  maximumConsequence: text("maximum_consequence").notNull(),
  riskOwner: text("risk_owner").notNull(),
  threatsJson: text("threats_json").notNull().default("[]"),
  consequencesJson: text("consequences_json").notNull().default("[]"),
  status: text("status").notNull().default("active"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [uniqueIndex("critical_risks_company_code_idx").on(table.companyId, table.code)]);

export const criticalControls = sqliteTable("critical_controls", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  riskId: integer("risk_id").notNull().references(() => criticalRisks.id),
  assetId: integer("asset_id").references(() => maintenanceAssets.id),
  code: text("code").notNull(),
  name: text("name").notNull(),
  controlClass: text("control_class").notNull().default("system"),
  controlType: text("control_type").notNull().default("preventive"),
  objective: text("objective").notNull(),
  performanceRequirement: text("performance_requirement").notNull(),
  owner: text("owner").notNull(),
  verificationFrequency: text("verification_frequency").notNull(),
  supportActivities: text("support_activities").notNull().default(""),
  health: text("health").notNull().default("unknown"),
  lastVerifiedAt: text("last_verified_at").notNull().default(""),
  status: text("status").notNull().default("active"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [uniqueIndex("critical_controls_company_code_idx").on(table.companyId, table.code)]);

export const criticalVerifications = sqliteTable("critical_verifications", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  controlId: integer("control_id").notNull().references(() => criticalControls.id),
  siteId: integer("site_id").references(() => clientSites.id),
  zoneId: integer("zone_id").references(() => hseZones.id),
  assetId: integer("asset_id").references(() => maintenanceAssets.id),
  verificationLevel: text("verification_level").notNull(),
  result: text("result").notNull(),
  clientKey: text("client_key").unique(),
  dicfDesign: text("dicf_design").notNull().default("compliant"),
  dicfImplementation: text("dicf_implementation").notNull().default("compliant"),
  dicfControl: text("dicf_control").notNull().default("compliant"),
  dicfFollowUp: text("dicf_follow_up").notNull().default("compliant"),
  controlState: text("control_state").notNull().default("active"),
  erosionFactor: text("erosion_factor").notNull().default(""),
  decision: text("decision").notNull().default("go"),
  immediateAction: text("immediate_action").notNull().default(""),
  justification: text("justification").notNull().default(""),
  signature: text("signature").notNull().default(""),
  language: text("language").notNull().default("fr"),
  capturedAt: text("captured_at").notNull().default(""),
  offlineDurationS: integer("offline_duration_s").notNull().default(0),
  evidence: text("evidence").notNull(),
  verifier: text("verifier").notNull(),
  latitude: text("latitude").notNull().default(""),
  longitude: text("longitude").notNull().default(""),
  verifiedAt: text("verified_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const criticalControlActions = sqliteTable("critical_control_actions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  verificationId: integer("verification_id").notNull().references(() => criticalVerifications.id),
  controlId: integer("control_id").notNull().references(() => criticalControls.id),
  title: text("title").notNull(),
  actionType: text("action_type").notNull().default("corrective"),
  owner: text("owner").notNull(),
  dueDate: text("due_date").notNull(),
  status: text("status").notNull().default("open"),
  effectivenessReview: text("effectiveness_review").notNull().default(""),
  effectivenessValidatedBy: text("effectiveness_validated_by").notNull().default(""),
  closedAt: text("closed_at").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("critical_control_actions_company_status_idx").on(table.companyId, table.status)]);

export const incidentReports = sqliteTable("incident_reports", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  reportNumber: text("report_number").notNull(),
  siteId: integer("site_id").notNull().references(() => clientSites.id),
  zoneId: integer("zone_id").references(() => hseZones.id),
  activityId: integer("activity_id").references(() => hseActivities.id),
  processId: integer("process_id").references(() => managementProcesses.id),
  departmentId: integer("department_id").references(() => companyDepartments.id),
  assetId: integer("asset_id").references(() => maintenanceAssets.id),
  criticalRiskId: integer("critical_risk_id").references(() => criticalRisks.id),
  title: text("title").notNull(),
  eventType: text("event_type").notNull().default("incident"),
  classification: text("classification").notNull().default("near_miss"),
  severity: text("severity").notNull().default("high"),
  occurredAt: text("occurred_at").notNull(),
  reportedAt: text("reported_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  reportedBy: text("reported_by").notNull(),
  personsInvolved: text("persons_involved").notNull().default(""),
  description: text("description").notNull(),
  immediateActions: text("immediate_actions").notNull().default(""),
  immediateCauses: text("immediate_causes").notNull().default(""),
  rootCauses: text("root_causes").notNull().default(""),
  lessonsLearned: text("lessons_learned").notNull().default(""),
  investigationMethod: text("investigation_method").notNull().default("ICAM / 5 Pourquoi"),
  investigator: text("investigator").notNull().default(""),
  status: text("status").notNull().default("investigation"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [uniqueIndex("incident_reports_company_number_idx").on(table.companyId, table.reportNumber)]);

export const incidentControlFailures = sqliteTable("incident_control_failures", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  incidentId: integer("incident_id").notNull().references(() => incidentReports.id),
  controlId: integer("control_id").notNull().references(() => criticalControls.id),
  failureStatus: text("failure_status").notNull().default("failed"),
  failureMode: text("failure_mode").notNull(),
  cause: text("cause").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [uniqueIndex("incident_control_failure_pair_idx").on(table.incidentId, table.controlId)]);

export const incidentActions = sqliteTable("incident_actions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  incidentId: integer("incident_id").notNull().references(() => incidentReports.id),
  controlId: integer("control_id").references(() => criticalControls.id),
  title: text("title").notNull(),
  actionType: text("action_type").notNull().default("corrective"),
  owner: text("owner").notNull(),
  dueDate: text("due_date").notNull(),
  status: text("status").notNull().default("open"),
  effectivenessReview: text("effectiveness_review").notNull().default(""),
  closedAt: text("closed_at").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const integratedHseRecords = sqliteTable("integrated_hse_records", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  recordType: text("record_type").notNull(),
  code: text("code").notNull(),
  title: text("title").notNull(),
  siteId: integer("site_id").references(() => clientSites.id),
  zoneId: integer("zone_id").references(() => hseZones.id),
  processId: integer("process_id").references(() => managementProcesses.id),
  departmentId: integer("department_id").references(() => companyDepartments.id),
  activityId: integer("activity_id").references(() => hseActivities.id),
  assetId: integer("asset_id").references(() => maintenanceAssets.id),
  criticalRiskId: integer("critical_risk_id").references(() => criticalRisks.id),
  owner: text("owner").notNull().default(""),
  severity: text("severity").notNull().default("medium"),
  status: text("status").notNull().default("draft"),
  dueDate: text("due_date").notNull().default(""),
  description: text("description").notNull().default(""),
  requirementsJson: text("requirements_json").notNull().default("{}"),
  evidence: text("evidence").notNull().default(""),
  createdBy: text("created_by").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  uniqueIndex("integrated_hse_records_company_code_idx").on(table.companyId, table.code),
  index("integrated_hse_records_company_type_idx").on(table.companyId, table.recordType),
]);

export const hrProfiles = sqliteTable("hr_profiles", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  employeeId: integer("employee_id").notNull().references(() => employees.id),
  siteId: integer("site_id").references(() => clientSites.id),
  departmentId: integer("department_id").references(() => companyDepartments.id),
  processId: integer("process_id").references(() => managementProcesses.id),
  managerEmployeeId: integer("manager_employee_id"),
  employmentStatus: text("employment_status").notNull().default("active"),
  hireDate: text("hire_date").notNull().default(""),
  exitDate: text("exit_date").notNull().default(""),
  emergencyContact: text("emergency_contact").notNull().default(""),
  skillsSummary: text("skills_summary").notNull().default(""),
  medicalFitness: text("medical_fitness").notNull().default("not_assessed"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  uniqueIndex("hr_profiles_company_employee_idx").on(table.companyId, table.employeeId),
]);

export const hrLifecycleRecords = sqliteTable("hr_lifecycle_records", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  employeeId: integer("employee_id").references(() => employees.id),
  recordType: text("record_type").notNull(),
  reference: text("reference").notNull(),
  title: text("title").notNull(),
  status: text("status").notNull().default("draft"),
  owner: text("owner").notNull().default(""),
  startDate: text("start_date").notNull().default(""),
  endDate: text("end_date").notNull().default(""),
  expiryDate: text("expiry_date").notNull().default(""),
  score: integer("score").notNull().default(0),
  detailsJson: text("details_json").notNull().default("{}"),
  evidence: text("evidence").notNull().default(""),
  createdBy: text("created_by").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  uniqueIndex("hr_lifecycle_company_reference_idx").on(table.companyId, table.reference),
  index("hr_lifecycle_company_type_idx").on(table.companyId, table.recordType),
]);

export const businessWorkflowInstances = sqliteTable("business_workflow_instances", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  targetType: text("target_type").notNull(),
  targetId: integer("target_id").notNull(),
  workflowCode: text("workflow_code").notNull(),
  currentStep: text("current_step").notNull().default("submitted"),
  status: text("status").notNull().default("open"),
  assignee: text("assignee").notNull().default(""),
  slaDueAt: text("sla_due_at").notNull().default(""),
  priority: text("priority").notNull().default("normal"),
  createdBy: text("created_by").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("business_workflows_company_status_idx").on(table.companyId, table.status)]);

export const businessWorkflowHistory = sqliteTable("business_workflow_history", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  workflowInstanceId: integer("workflow_instance_id").notNull().references(() => businessWorkflowInstances.id),
  fromStep: text("from_step").notNull().default(""),
  toStep: text("to_step").notNull(),
  decision: text("decision").notNull(),
  comment: text("comment").notNull().default(""),
  actor: text("actor").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const suppliers = sqliteTable("suppliers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").references(() => companies.id),
  name: text("name").notNull(),
  contactName: text("contact_name").notNull().default(""),
  email: text("email").notNull().default(""),
  phone: text("phone").notNull().default(""),
  taxId: text("tax_id").notNull().default(""),
  supplierType: text("supplier_type").notNull().default("supplier"),
  category: text("category").notNull().default(""),
  scope: text("scope").notNull().default(""),
  qualificationStatus: text("qualification_status").notNull().default("pending"),
  riskLevel: text("risk_level").notNull().default("not_assessed"),
  averageScore: integer("average_score").notNull().default(0),
  lastEvaluationAt: text("last_evaluation_at").notNull().default(""),
  nextEvaluationAt: text("next_evaluation_at").notNull().default(""),
  requirementsAcknowledgedAt: text("requirements_acknowledged_at").notNull().default(""),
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
  companyId: integer("company_id").references(() => companies.id),
  supplierId: integer("supplier_id").notNull().references(() => suppliers.id),
  projectId: integer("project_id").references(() => projects.id),
  inventoryItemId: integer("inventory_item_id").references(() => inventoryItems.id),
  procurementConsultationId: integer("procurement_consultation_id"),
  number: text("number").notNull().unique(),
  title: text("title").notNull(),
  orderType: text("order_type").notNull().default("product"),
  specifications: text("specifications").notNull().default(""),
  acceptanceCriteria: text("acceptance_criteria").notNull().default(""),
  requirementsCommunicatedAt: text("requirements_communicated_at").notNull().default(""),
  status: text("status").notNull().default("draft"),
  totalXof: integer("total_xof").notNull().default(0),
  requestedQuantity: integer("requested_quantity").notNull().default(0),
  receivedQuantity: integer("received_quantity").notNull().default(0),
  reorderSource: text("reorder_source").notNull().default("manual"),
  expectedDate: text("expected_date").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const procurementPolicies = sqliteTable("procurement_policies", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  highValueThresholdXof: integer("high_value_threshold_xof").notNull().default(0),
  defaultTechnicalWeight: integer("default_technical_weight").notNull().default(70),
  defaultFinancialWeight: integer("default_financial_weight").notNull().default(30),
  lowEvaluatorCount: integer("low_evaluator_count").notNull().default(2),
  highEvaluatorCount: integer("high_evaluator_count").notNull().default(3),
  reviewPeriodMonths: integer("review_period_months").notNull().default(12),
  createdBy: text("created_by").notNull(),
  updatedAt: text("updated_at").notNull(),
}, (table) => [
  uniqueIndex("procurement_policies_company_idx").on(table.companyId),
]);

export const procurementConsultations = sqliteTable("procurement_consultations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  reference: text("reference").notNull().unique(),
  method: text("method").notNull().default("DRP"),
  title: text("title").notNull(),
  scope: text("scope").notNull(),
  specifications: text("specifications").notNull(),
  estimatedAmountXof: integer("estimated_amount_xof").notNull().default(0),
  technicalWeight: integer("technical_weight").notNull().default(70),
  financialWeight: integer("financial_weight").notNull().default(30),
  requiredEvaluatorCount: integer("required_evaluator_count").notNull().default(2),
  status: text("status").notNull().default("draft"),
  submissionDeadline: text("submission_deadline").notNull().default(""),
  awardedBidId: integer("awarded_bid_id"),
  awardDecision: text("award_decision").notNull().default(""),
  evaluationObjective: text("evaluation_objective").notNull().default(""),
  procedureSummary: text("procedure_summary").notNull().default(""),
  evaluationHighlights: text("evaluation_highlights").notNull().default(""),
  clarificationPoints: text("clarification_points").notNull().default(""),
  provisionalRecommendation: text("provisional_recommendation").notNull().default(""),
  reportStatus: text("report_status").notNull().default("draft"),
  reportFinalizedAt: text("report_finalized_at").notNull().default(""),
  createdBy: text("created_by").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index("procurement_consultations_company_status_idx").on(table.companyId, table.status),
]);

export const procurementCriteria = sqliteTable("procurement_criteria", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  consultationId: integer("consultation_id").notNull().references(() => procurementConsultations.id),
  axis: text("axis").notNull(),
  category: text("category").notNull().default("Critères techniques"),
  label: text("label").notNull(),
  description: text("description").notNull().default(""),
  weight: integer("weight").notNull().default(0),
  required: integer("required", { mode: "boolean" }).notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index("procurement_criteria_consultation_idx").on(table.consultationId, table.axis),
]);

export const procurementBids = sqliteTable("procurement_bids", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  consultationId: integer("consultation_id").notNull().references(() => procurementConsultations.id),
  supplierId: integer("supplier_id").notNull().references(() => suppliers.id),
  offerReference: text("offer_reference").notNull().default(""),
  amountXof: integer("amount_xof").notNull().default(0),
  status: text("status").notNull().default("submitted"),
  submittedAt: text("submitted_at").notNull(),
  technicalAverage: integer("technical_average").notNull().default(0),
  financialAverage: integer("financial_average").notNull().default(0),
  weightedScore: integer("weighted_score").notNull().default(0),
  evaluationCount: integer("evaluation_count").notNull().default(0),
  decisionNote: text("decision_note").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  uniqueIndex("procurement_bids_consultation_supplier_idx").on(table.consultationId, table.supplierId),
  index("procurement_bids_company_idx").on(table.companyId),
]);

export const procurementEvaluations = sqliteTable("procurement_evaluations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  consultationId: integer("consultation_id").notNull().references(() => procurementConsultations.id),
  bidId: integer("bid_id").notNull().references(() => procurementBids.id),
  evaluatorEmail: text("evaluator_email").notNull(),
  evaluatorName: text("evaluator_name").notNull(),
  technicalScore: integer("technical_score").notNull().default(0),
  financialScore: integer("financial_score").notNull().default(0),
  weightedScore: integer("weighted_score").notNull().default(0),
  recommendation: text("recommendation").notNull().default("qualified"),
  comment: text("comment").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull(),
}, (table) => [
  uniqueIndex("procurement_evaluations_bid_evaluator_idx").on(table.bidId, table.evaluatorEmail),
  index("procurement_evaluations_company_idx").on(table.companyId),
]);

export const procurementEvaluationScores = sqliteTable("procurement_evaluation_scores", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  evaluationId: integer("evaluation_id").notNull().references(() => procurementEvaluations.id),
  criterionId: integer("criterion_id").notNull().references(() => procurementCriteria.id),
  score: integer("score").notNull().default(0),
  comment: text("comment").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  uniqueIndex("procurement_evaluation_scores_pair_idx").on(table.evaluationId, table.criterionId),
]);

export const supplierRiskAssessments = sqliteTable("supplier_risk_assessments", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  supplierId: integer("supplier_id").notNull().references(() => suppliers.id),
  scope: text("scope").notNull(),
  riskCategory: text("risk_category").notNull(),
  likelihood: integer("likelihood").notNull().default(1),
  impact: integer("impact").notNull().default(1),
  riskScore: integer("risk_score").notNull().default(1),
  controls: text("controls").notNull().default(""),
  residualLikelihood: integer("residual_likelihood").notNull().default(1),
  residualImpact: integer("residual_impact").notNull().default(1),
  residualScore: integer("residual_score").notNull().default(1),
  owner: text("owner").notNull().default(""),
  reviewDate: text("review_date").notNull().default(""),
  status: text("status").notNull().default("open"),
  createdBy: text("created_by").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index("supplier_risks_company_supplier_idx").on(table.companyId, table.supplierId),
]);

export const supplierPerformanceReviews = sqliteTable("supplier_performance_reviews", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  supplierId: integer("supplier_id").notNull().references(() => suppliers.id),
  period: text("period").notNull(),
  qualityScore: integer("quality_score").notNull().default(0),
  deliveryScore: integer("delivery_score").notNull().default(0),
  serviceScore: integer("service_score").notNull().default(0),
  complianceScore: integer("compliance_score").notNull().default(0),
  hseScore: integer("hse_score").notNull().default(0),
  overallScore: integer("overall_score").notNull().default(0),
  decision: text("decision").notNull(),
  observations: text("observations").notNull().default(""),
  improvementPlan: text("improvement_plan").notNull().default(""),
  nextReviewAt: text("next_review_at").notNull().default(""),
  evaluatedBy: text("evaluated_by").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index("supplier_reviews_company_supplier_idx").on(table.companyId, table.supplierId),
]);

export const supplierConformityChecks = sqliteTable("supplier_conformity_checks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  supplierId: integer("supplier_id").notNull().references(() => suppliers.id),
  purchaseOrderId: integer("purchase_order_id").references(() => purchaseOrders.id),
  checkType: text("check_type").notNull().default("delivery"),
  criteria: text("criteria").notNull(),
  conformityStatus: text("conformity_status").notNull(),
  observations: text("observations").notNull().default(""),
  nonconformityAction: text("nonconformity_action").notNull().default(""),
  inspector: text("inspector").notNull(),
  checkDate: text("check_date").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index("supplier_checks_company_supplier_idx").on(table.companyId, table.supplierId),
]);

export const supplierRequirementCommunications = sqliteTable("supplier_requirement_communications", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  supplierId: integer("supplier_id").notNull().references(() => suppliers.id),
  consultationId: integer("consultation_id").references(() => procurementConsultations.id),
  purchaseOrderId: integer("purchase_order_id").references(() => purchaseOrders.id),
  subject: text("subject").notNull(),
  requirements: text("requirements").notNull(),
  channel: text("channel").notNull().default("email"),
  recipient: text("recipient").notNull(),
  status: text("status").notNull().default("sent"),
  communicatedAt: text("communicated_at").notNull(),
  acknowledgedAt: text("acknowledged_at").notNull().default(""),
  createdBy: text("created_by").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index("supplier_requirements_company_supplier_idx").on(table.companyId, table.supplierId),
]);

export const procurementEvidenceRecords = sqliteTable("procurement_evidence_records", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  entityType: text("entity_type").notNull().default("supplier"),
  entityId: integer("entity_id").notNull().default(0),
  recordType: text("record_type").notNull(),
  title: text("title").notNull(),
  documentReference: text("document_reference").notNull().default(""),
  retentionUntil: text("retention_until").notNull().default(""),
  status: text("status").notNull().default("valid"),
  createdBy: text("created_by").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index("procurement_evidence_company_idx").on(table.companyId, table.recordType),
]);

export const maintenanceWorkOrders = sqliteTable("maintenance_work_orders", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  assetId: integer("asset_id").notNull().references(() => maintenanceAssets.id),
  interventionId: integer("intervention_id").references(() => interventions.id),
  reference: text("reference").notNull().unique(),
  workType: text("work_type").notNull().default("corrective"),
  status: text("status").notNull().default("reported"),
  priority: text("priority").notNull().default("normal"),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  assignedTo: text("assigned_to").notNull().default(""),
  source: text("source").notNull().default("internal"),
  reporterName: text("reporter_name").notNull().default(""),
  reporterContact: text("reporter_contact").notNull().default(""),
  trackingToken: text("tracking_token").unique(),
  dueDate: text("due_date").notNull().default(""),
  reportedAt: text("reported_at").notNull(),
  acknowledgedAt: text("acknowledged_at").notNull().default(""),
  startedAt: text("started_at").notNull().default(""),
  restoredAt: text("restored_at").notNull().default(""),
  completedAt: text("completed_at").notNull().default(""),
  failureMode: text("failure_mode").notNull().default(""),
  rootCause: text("root_cause").notNull().default(""),
  resolution: text("resolution").notNull().default(""),
  downtimeMinutes: integer("downtime_minutes").notNull().default(0),
  laborMinutes: integer("labor_minutes").notNull().default(0),
  laborCostXof: integer("labor_cost_xof").notNull().default(0),
  partsCostXof: integer("parts_cost_xof").notNull().default(0),
  externalCostXof: integer("external_cost_xof").notNull().default(0),
  feedbackRating: integer("feedback_rating").notNull().default(0),
  feedbackComment: text("feedback_comment").notNull().default(""),
  feedbackAt: text("feedback_at").notNull().default(""),
  createdBy: text("created_by").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index("maintenance_work_orders_company_status_idx").on(table.companyId, table.status),
  index("maintenance_work_orders_asset_idx").on(table.assetId),
  index("maintenance_work_orders_intervention_idx").on(table.interventionId),
]);

export const assetSpareParts = sqliteTable("asset_spare_parts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  assetId: integer("asset_id").notNull().references(() => maintenanceAssets.id),
  inventoryItemId: integer("inventory_item_id").notNull().references(() => inventoryItems.id),
  recommendedQuantity: integer("recommended_quantity").notNull().default(1),
  criticality: text("criticality").notNull().default("medium"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  uniqueIndex("asset_spare_parts_pair_idx").on(table.assetId, table.inventoryItemId),
]);

export const maintenanceWorkOrderParts = sqliteTable("maintenance_work_order_parts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  workOrderId: integer("work_order_id").notNull().references(() => maintenanceWorkOrders.id),
  inventoryItemId: integer("inventory_item_id").notNull().references(() => inventoryItems.id),
  quantityPlanned: integer("quantity_planned").notNull().default(0),
  quantityUsed: integer("quantity_used").notNull().default(0),
  unitCostXof: integer("unit_cost_xof").notNull().default(0),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  uniqueIndex("maintenance_work_order_parts_pair_idx").on(table.workOrderId, table.inventoryItemId),
]);

export const inventoryMovements = sqliteTable("inventory_movements", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  inventoryItemId: integer("inventory_item_id").notNull().references(() => inventoryItems.id),
  workOrderId: integer("work_order_id").references(() => maintenanceWorkOrders.id),
  purchaseOrderId: integer("purchase_order_id").references(() => purchaseOrders.id),
  movementType: text("movement_type").notNull(),
  quantity: integer("quantity").notNull(),
  unitCostXof: integer("unit_cost_xof").notNull().default(0),
  reference: text("reference").notNull().default(""),
  note: text("note").notNull().default(""),
  occurredAt: text("occurred_at").notNull(),
  actor: text("actor").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index("inventory_movements_company_item_idx").on(table.companyId, table.inventoryItemId),
]);

export const productionReadings = sqliteTable("production_readings", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  assetId: integer("asset_id").notNull().references(() => maintenanceAssets.id),
  periodStart: text("period_start").notNull(),
  periodEnd: text("period_end").notNull(),
  plannedMinutes: integer("planned_minutes").notNull().default(0),
  downtimeMinutes: integer("downtime_minutes").notNull().default(0),
  totalUnits: integer("total_units").notNull().default(0),
  goodUnits: integer("good_units").notNull().default(0),
  idealCycleSeconds: integer("ideal_cycle_seconds").notNull().default(0),
  createdBy: text("created_by").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index("production_readings_company_asset_idx").on(table.companyId, table.assetId),
]);

export const iotDevices = sqliteTable("iot_devices", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull().references(() => companies.id),
  assetId: integer("asset_id").notNull().references(() => maintenanceAssets.id),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  deviceType: text("device_type").notNull().default("sensor"),
  status: text("status").notNull().default("active"),
  metric: text("metric").notNull(),
  unit: text("unit").notNull().default(""),
  thresholdMin: text("threshold_min").notNull().default(""),
  thresholdMax: text("threshold_max").notNull().default(""),
  secretHash: text("secret_hash").notNull(),
  lastSeenAt: text("last_seen_at").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index("iot_devices_company_asset_idx").on(table.companyId, table.assetId),
]);

export const iotReadings = sqliteTable("iot_readings", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  deviceId: integer("device_id").notNull().references(() => iotDevices.id),
  assetId: integer("asset_id").notNull().references(() => maintenanceAssets.id),
  metric: text("metric").notNull(),
  value: text("value").notNull(),
  unit: text("unit").notNull().default(""),
  source: text("source").notNull().default("device"),
  capturedAt: text("captured_at").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index("iot_readings_device_captured_idx").on(table.deviceId, table.capturedAt),
]);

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
  purpose: text("purpose").notNull().default("document"),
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
  companyId: integer("company_id").references(() => companies.id),
  userEmail: text("user_email").notNull(),
  title: text("title").notNull(),
  message: text("message").notNull(),
  type: text("type").notNull().default("info"),
  entityType: text("entity_type").notNull().default(""),
  entityId: integer("entity_id"),
  dedupeKey: text("dedupe_key").unique(),
  isRead: integer("is_read", { mode: "boolean" }).notNull().default(false),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index("notifications_company_user_idx").on(table.companyId, table.userEmail),
]);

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
  companyId: integer("company_id").references(() => companies.id),
  userEmail: text("user_email").notNull(),
  title: text("title").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index("ai_conversations_company_user_idx").on(table.companyId, table.userEmail),
]);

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
