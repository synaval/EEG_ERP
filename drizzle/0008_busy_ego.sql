CREATE TABLE `company_departments` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`company_id` integer NOT NULL,
	`parent_id` integer,
	`site_id` integer,
	`code` text DEFAULT '' NOT NULL,
	`name` text NOT NULL,
	`department_type` text DEFAULT 'department' NOT NULL,
	`manager_name` text DEFAULT '' NOT NULL,
	`manager_email` text DEFAULT '' NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`site_id`) REFERENCES `client_sites`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `company_departments_company_code_idx` ON `company_departments` (`company_id`,`code`);--> statement-breakpoint
CREATE TABLE `company_invitations` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`company_id` integer NOT NULL,
	`email` text NOT NULL,
	`role_id` integer NOT NULL,
	`site_id` integer,
	`department_id` integer,
	`token` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`expires_at` text NOT NULL,
	`invited_by` text NOT NULL,
	`accepted_at` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`role_id`) REFERENCES `company_roles`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`site_id`) REFERENCES `client_sites`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`department_id`) REFERENCES `company_departments`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `company_invitations_token_unique` ON `company_invitations` (`token`);--> statement-breakpoint
CREATE TABLE `company_memberships` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`company_id` integer NOT NULL,
	`email` text NOT NULL,
	`display_name` text DEFAULT '' NOT NULL,
	`job_title` text DEFAULT '' NOT NULL,
	`role_id` integer NOT NULL,
	`site_id` integer,
	`department_id` integer,
	`status` text DEFAULT 'invited' NOT NULL,
	`invited_by` text DEFAULT '' NOT NULL,
	`invited_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`accepted_at` text DEFAULT '' NOT NULL,
	`last_access_at` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`role_id`) REFERENCES `company_roles`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`site_id`) REFERENCES `client_sites`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`department_id`) REFERENCES `company_departments`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `company_memberships_company_email_idx` ON `company_memberships` (`company_id`,`email`);--> statement-breakpoint
CREATE TABLE `company_roles` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`company_id` integer NOT NULL,
	`code` text NOT NULL,
	`name` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`is_system` integer DEFAULT false NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `company_roles_company_code_idx` ON `company_roles` (`company_id`,`code`);--> statement-breakpoint
CREATE TABLE `management_processes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`company_id` integer NOT NULL,
	`department_id` integer,
	`code` text NOT NULL,
	`name` text NOT NULL,
	`process_type` text DEFAULT 'core' NOT NULL,
	`owner_name` text DEFAULT '' NOT NULL,
	`purpose` text DEFAULT '' NOT NULL,
	`inputs` text DEFAULT '' NOT NULL,
	`outputs` text DEFAULT '' NOT NULL,
	`kpis` text DEFAULT '' NOT NULL,
	`risks` text DEFAULT '' NOT NULL,
	`interactions` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`version` text DEFAULT '1.0' NOT NULL,
	`review_date` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`department_id`) REFERENCES `company_departments`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `management_processes_company_code_idx` ON `management_processes` (`company_id`,`code`);--> statement-breakpoint
CREATE TABLE `process_links` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`company_id` integer NOT NULL,
	`from_process_id` integer NOT NULL,
	`to_process_id` integer NOT NULL,
	`relationship` text DEFAULT 'feeds' NOT NULL,
	`label` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`from_process_id`) REFERENCES `management_processes`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`to_process_id`) REFERENCES `management_processes`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `process_links_pair_idx` ON `process_links` (`from_process_id`,`to_process_id`);--> statement-breakpoint
CREATE TABLE `role_permissions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`role_id` integer NOT NULL,
	`permission_key` text NOT NULL,
	`allowed` integer DEFAULT true NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`role_id`) REFERENCES `company_roles`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `role_permissions_role_key_idx` ON `role_permissions` (`role_id`,`permission_key`);--> statement-breakpoint
ALTER TABLE `client_sites` ADD `site_code` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `client_sites` ADD `site_type` text DEFAULT 'operational' NOT NULL;--> statement-breakpoint
ALTER TABLE `client_sites` ADD `phone` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `client_sites` ADD `email` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `client_sites` ADD `manager_name` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `client_sites` ADD `latitude` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `client_sites` ADD `longitude` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `client_sites` ADD `timezone` text DEFAULT 'Africa/Dakar' NOT NULL;--> statement-breakpoint
ALTER TABLE `client_sites` ADD `notes` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `companies` ADD `trade_name` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `companies` ADD `legal_form` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `companies` ADD `registration_number` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `companies` ADD `tax_id` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `companies` ADD `vat_number` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `companies` ADD `email` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `companies` ADD `phone` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `companies` ADD `mobile` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `companies` ADD `postal_code` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `companies` ADD `city` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `companies` ADD `region` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `companies` ADD `address_complement` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `companies` ADD `billing_address` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `companies` ADD `bank_name` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `companies` ADD `bank_account` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `companies` ADD `iban` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `companies` ADD `bic_swift` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `companies` ADD `capital_xof` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `companies` ADD `employee_count` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `companies` ADD `management_system_type` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `companies` ADD `certification_scope` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `companies` ADD `logo_object_key` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `companies` ADD `logo_content_type` text DEFAULT '' NOT NULL;