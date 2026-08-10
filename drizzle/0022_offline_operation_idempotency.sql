CREATE TABLE `offline_operation_receipts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`offline_id` text NOT NULL,
	`company_id` integer REFERENCES `companies`(`id`),
	`user_email` text NOT NULL,
	`action` text NOT NULL,
	`response_json` text NOT NULL,
	`response_status` integer NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `offline_operation_receipts_offline_id_unique` ON `offline_operation_receipts` (`offline_id`);
