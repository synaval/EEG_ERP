CREATE TABLE `asset_actions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`asset_id` integer NOT NULL,
	`action_type` text DEFAULT 'maintenance' NOT NULL,
	`title` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`priority` text DEFAULT 'normal' NOT NULL,
	`assigned_to` text DEFAULT '' NOT NULL,
	`due_date` text DEFAULT '' NOT NULL,
	`completed_at` text DEFAULT '' NOT NULL,
	`source_type` text DEFAULT 'manual' NOT NULL,
	`source_id` integer,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`asset_id`) REFERENCES `maintenance_assets`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `asset_maintenance_plans` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`asset_id` integer NOT NULL,
	`name` text NOT NULL,
	`trigger_type` text DEFAULT 'time' NOT NULL,
	`interval_value` integer DEFAULT 12 NOT NULL,
	`interval_unit` text DEFAULT 'months' NOT NULL,
	`last_reading` integer DEFAULT 0 NOT NULL,
	`next_due_value` integer DEFAULT 0 NOT NULL,
	`next_due_date` text DEFAULT '' NOT NULL,
	`template_id` integer,
	`active` integer DEFAULT true NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`asset_id`) REFERENCES `maintenance_assets`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`template_id`) REFERENCES `inspection_templates`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `asset_observations` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`asset_id` integer NOT NULL,
	`category` text DEFAULT 'maintenance' NOT NULL,
	`title` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`severity` text DEFAULT 'medium' NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`reported_by` text NOT NULL,
	`resolution` text DEFAULT '' NOT NULL,
	`resolved_at` text DEFAULT '' NOT NULL,
	`offline_id` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`asset_id`) REFERENCES `maintenance_assets`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `asset_observations_offline_id_unique` ON `asset_observations` (`offline_id`);--> statement-breakpoint
CREATE TABLE `asset_type_template_links` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`asset_type_id` integer NOT NULL,
	`template_id` integer NOT NULL,
	`required` integer DEFAULT true NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`asset_type_id`) REFERENCES `asset_types`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`template_id`) REFERENCES `inspection_templates`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `asset_type_template_pair_idx` ON `asset_type_template_links` (`asset_type_id`,`template_id`);--> statement-breakpoint
CREATE TABLE `asset_types` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`company_id` integer NOT NULL,
	`code` text NOT NULL,
	`name` text NOT NULL,
	`icon` text DEFAULT 'equipment' NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`fields_json` text DEFAULT '[]' NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `asset_types_company_code_idx` ON `asset_types` (`company_id`,`code`);--> statement-breakpoint
CREATE TABLE `asset_usage_readings` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`asset_id` integer NOT NULL,
	`reading_type` text DEFAULT 'runtime' NOT NULL,
	`value` integer DEFAULT 0 NOT NULL,
	`unit` text DEFAULT 'heures' NOT NULL,
	`source` text DEFAULT 'manual' NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`captured_at` text NOT NULL,
	`recorded_by` text NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`asset_id`) REFERENCES `maintenance_assets`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
ALTER TABLE `attachments` ADD `purpose` text DEFAULT 'document' NOT NULL;--> statement-breakpoint
ALTER TABLE `maintenance_assets` ADD `company_id` integer REFERENCES companies(id);--> statement-breakpoint
ALTER TABLE `maintenance_assets` ADD `site_id` integer REFERENCES client_sites(id);--> statement-breakpoint
ALTER TABLE `maintenance_assets` ADD `asset_type_id` integer;--> statement-breakpoint
ALTER TABLE `maintenance_assets` ADD `unique_code` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `maintenance_assets` ADD `description` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `maintenance_assets` ADD `supplier_name` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `maintenance_assets` ADD `acquisition_date` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `maintenance_assets` ADD `commissioning_date` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `maintenance_assets` ADD `warranty_expires_at` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `maintenance_assets` ADD `purchase_price_xof` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `maintenance_assets` ADD `attributes_json` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `maintenance_assets` ADD `latitude` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `maintenance_assets` ADD `longitude` text DEFAULT '' NOT NULL;--> statement-breakpoint
UPDATE `maintenance_assets`
SET `unique_code` = 'AST-' || printf('%06d', `id`)
WHERE trim(`unique_code`) = '';--> statement-breakpoint
UPDATE `maintenance_assets`
SET `company_id` = (
	SELECT `company_id` FROM `clients` WHERE `clients`.`id` = `maintenance_assets`.`client_id`
)
WHERE `company_id` IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `maintenance_assets_unique_code_idx` ON `maintenance_assets` (`company_id`,`unique_code`);
