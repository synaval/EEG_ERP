CREATE TABLE `company_agent_codes` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `company_id` integer NOT NULL REFERENCES `companies`(`id`),
  `label` text NOT NULL,
  `agent_role` text NOT NULL DEFAULT 'technician',
  `secret_hash` text NOT NULL,
  `active` integer NOT NULL DEFAULT true,
  `expires_at` text NOT NULL DEFAULT '',
  `last_used_at` text NOT NULL DEFAULT '',
  `created_by` text NOT NULL,
  `created_at` text NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX `company_agent_codes_company_active_idx` ON `company_agent_codes` (`company_id`,`active`);
--> statement-breakpoint
ALTER TABLE `maintenance_work_orders` ADD `intervention_id` integer REFERENCES `interventions`(`id`);
--> statement-breakpoint
ALTER TABLE `maintenance_work_orders` ADD `source` text NOT NULL DEFAULT 'internal';
--> statement-breakpoint
ALTER TABLE `maintenance_work_orders` ADD `reporter_name` text NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE `maintenance_work_orders` ADD `reporter_contact` text NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE `maintenance_work_orders` ADD `tracking_token` text;
--> statement-breakpoint
CREATE UNIQUE INDEX `maintenance_work_orders_tracking_token_unique` ON `maintenance_work_orders` (`tracking_token`);
--> statement-breakpoint
ALTER TABLE `maintenance_work_orders` ADD `feedback_rating` integer NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE `maintenance_work_orders` ADD `feedback_comment` text NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE `maintenance_work_orders` ADD `feedback_at` text NOT NULL DEFAULT '';
--> statement-breakpoint
CREATE INDEX `maintenance_work_orders_intervention_idx` ON `maintenance_work_orders` (`intervention_id`);
