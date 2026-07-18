CREATE TABLE `audit_events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`entity_type` text NOT NULL,
	`entity_id` integer NOT NULL,
	`action` text NOT NULL,
	`actor` text NOT NULL,
	`metadata_json` text DEFAULT '{}' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE `document_lines` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`document_id` integer NOT NULL,
	`description` text NOT NULL,
	`quantity` integer DEFAULT 1 NOT NULL,
	`unit` text DEFAULT 'u' NOT NULL,
	`unit_price_xof` integer DEFAULT 0 NOT NULL,
	`vat_rate` integer DEFAULT 18 NOT NULL,
	`line_total_xof` integer DEFAULT 0 NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`document_id`) REFERENCES `documents`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `inspection_responses` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`run_id` integer NOT NULL,
	`item_id` integer NOT NULL,
	`result` text NOT NULL,
	`observation` text DEFAULT '' NOT NULL,
	`evidence_attachment_id` integer,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`run_id`) REFERENCES `inspection_runs`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`item_id`) REFERENCES `inspection_template_items`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `inspection_response_run_item_idx` ON `inspection_responses` (`run_id`,`item_id`);--> statement-breakpoint
CREATE TABLE `inspection_runs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`intervention_id` integer NOT NULL,
	`asset_id` integer NOT NULL,
	`template_id` integer NOT NULL,
	`status` text DEFAULT 'in_progress' NOT NULL,
	`verdict` text DEFAULT 'pending' NOT NULL,
	`inspector_name` text DEFAULT '' NOT NULL,
	`started_at` text NOT NULL,
	`completed_at` text DEFAULT '' NOT NULL,
	`next_due_date` text DEFAULT '' NOT NULL,
	`report_hash` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`intervention_id`) REFERENCES `interventions`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`asset_id`) REFERENCES `maintenance_assets`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`template_id`) REFERENCES `inspection_templates`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `inspection_template_items` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`template_id` integer NOT NULL,
	`code` text NOT NULL,
	`section` text DEFAULT 'Contrôles' NOT NULL,
	`label` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`critical` integer DEFAULT false NOT NULL,
	`required` integer DEFAULT true NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`template_id`) REFERENCES `inspection_templates`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `inspection_templates` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`code` text NOT NULL,
	`category` text DEFAULT 'vgp' NOT NULL,
	`validity_months` integer DEFAULT 12 NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `inspection_templates_code_unique` ON `inspection_templates` (`code`);--> statement-breakpoint
CREATE TABLE `quote_decisions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`document_id` integer NOT NULL,
	`decision` text NOT NULL,
	`signer_name` text DEFAULT '' NOT NULL,
	`signer_email` text DEFAULT '' NOT NULL,
	`comment` text DEFAULT '' NOT NULL,
	`signature_object_key` text DEFAULT '' NOT NULL,
	`decided_at` text NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`document_id`) REFERENCES `documents`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
ALTER TABLE `documents` ADD `subtotal_xof` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `documents` ADD `vat_xof` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
UPDATE `documents` SET `subtotal_xof` = `total_xof` WHERE `subtotal_xof` = 0 AND `total_xof` > 0;--> statement-breakpoint
ALTER TABLE `documents` ADD `decided_at` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `documents` ADD `rejection_reason` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `interventions` ADD `asset_id` integer;--> statement-breakpoint
ALTER TABLE `maintenance_assets` ADD `asset_type` text DEFAULT 'equipment' NOT NULL;--> statement-breakpoint
ALTER TABLE `maintenance_assets` ADD `manufacturer` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `maintenance_assets` ADD `model` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `maintenance_assets` ADD `control_family` text DEFAULT 'vgp_lifting' NOT NULL;--> statement-breakpoint
ALTER TABLE `maintenance_assets` ADD `control_frequency_months` integer DEFAULT 12 NOT NULL;--> statement-breakpoint
ALTER TABLE `maintenance_assets` ADD `last_control_at` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `maintenance_assets` ADD `next_control_at` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `maintenance_assets` ADD `compliance_status` text DEFAULT 'unknown' NOT NULL;--> statement-breakpoint
ALTER TABLE `maintenance_assets` ADD `qr_token` text;--> statement-breakpoint
UPDATE `maintenance_assets` SET `qr_token` = lower(hex(randomblob(16))) WHERE `qr_token` IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `maintenance_assets_qr_token_unique` ON `maintenance_assets` (`qr_token`);
