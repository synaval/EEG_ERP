import { sql } from "drizzle-orm";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const clients = sqliteTable("clients", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  company: text("company").notNull().default(""),
  email: text("email").notNull().default(""),
  phone: text("phone").notNull().default(""),
  status: text("status").notNull().default("prospect"),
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
  clientId: integer("client_id").notNull().references(() => clients.id),
  dealId: integer("deal_id").references(() => deals.id),
  kind: text("kind").notNull().default("quote"),
  number: text("number").notNull().unique(),
  title: text("title").notNull(),
  status: text("status").notNull().default("draft"),
  totalXof: integer("total_xof").notNull().default(0),
  depositPercent: integer("deposit_percent").notNull().default(50),
  dueDate: text("due_date").notNull().default(""),
  notes: text("notes").notNull().default(""),
  paymentToken: text("payment_token").notNull().unique(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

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
  clientId: integer("client_id").notNull().references(() => clients.id),
  projectId: integer("project_id").references(() => projects.id),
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

export const maintenanceAssets = sqliteTable("maintenance_assets", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  clientId: integer("client_id").notNull().references(() => clients.id),
  name: text("name").notNull(),
  serialNumber: text("serial_number").notNull().default(""),
  location: text("location").notNull().default(""),
  maintenancePlan: text("maintenance_plan").notNull().default("preventive"),
  lastMaintenance: text("last_maintenance").notNull().default(""),
  nextMaintenance: text("next_maintenance").notNull().default(""),
  status: text("status").notNull().default("operational"),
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
