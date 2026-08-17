ALTER TABLE `critical_verifications` ADD `client_key` text;
--> statement-breakpoint
ALTER TABLE `critical_verifications` ADD `dicf_design` text DEFAULT 'compliant' NOT NULL;
--> statement-breakpoint
ALTER TABLE `critical_verifications` ADD `dicf_implementation` text DEFAULT 'compliant' NOT NULL;
--> statement-breakpoint
ALTER TABLE `critical_verifications` ADD `dicf_control` text DEFAULT 'compliant' NOT NULL;
--> statement-breakpoint
ALTER TABLE `critical_verifications` ADD `dicf_follow_up` text DEFAULT 'compliant' NOT NULL;
--> statement-breakpoint
ALTER TABLE `critical_verifications` ADD `control_state` text DEFAULT 'active' NOT NULL;
--> statement-breakpoint
ALTER TABLE `critical_verifications` ADD `erosion_factor` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `critical_verifications` ADD `decision` text DEFAULT 'go' NOT NULL;
--> statement-breakpoint
ALTER TABLE `critical_verifications` ADD `immediate_action` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `critical_verifications` ADD `justification` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `critical_verifications` ADD `signature` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `critical_verifications` ADD `language` text DEFAULT 'fr' NOT NULL;
--> statement-breakpoint
ALTER TABLE `critical_verifications` ADD `captured_at` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `critical_verifications` ADD `offline_duration_s` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX `critical_verifications_client_key_unique` ON `critical_verifications` (`client_key`);
--> statement-breakpoint
CREATE TABLE `critical_control_actions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`company_id` integer NOT NULL,
	`verification_id` integer NOT NULL,
	`control_id` integer NOT NULL,
	`title` text NOT NULL,
	`action_type` text DEFAULT 'corrective' NOT NULL,
	`owner` text NOT NULL,
	`due_date` text NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`effectiveness_review` text DEFAULT '' NOT NULL,
	`effectiveness_validated_by` text DEFAULT '' NOT NULL,
	`closed_at` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`verification_id`) REFERENCES `critical_verifications`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`control_id`) REFERENCES `critical_controls`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `critical_control_actions_company_status_idx` ON `critical_control_actions` (`company_id`,`status`);
