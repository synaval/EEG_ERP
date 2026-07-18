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
