CREATE TABLE `export_jobs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`resource` text NOT NULL,
	`format` text DEFAULT 'csv' NOT NULL,
	`status` text DEFAULT 'completed' NOT NULL,
	`record_count` integer DEFAULT 0 NOT NULL,
	`filename` text NOT NULL,
	`requested_by` text NOT NULL,
	`completed_at` text NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE `sync_connectors` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`resource_group` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`schedule` text DEFAULT 'manual' NOT NULL,
	`status` text DEFAULT 'ready' NOT NULL,
	`enabled` integer DEFAULT true NOT NULL,
	`incremental` integer DEFAULT true NOT NULL,
	`last_cursor` text DEFAULT '{}' NOT NULL,
	`last_started_at` text DEFAULT '' NOT NULL,
	`last_completed_at` text DEFAULT '' NOT NULL,
	`last_error` text DEFAULT '' NOT NULL,
	`records_processed` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sync_connectors_name_unique` ON `sync_connectors` (`name`);--> statement-breakpoint
CREATE TABLE `sync_runs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`connector_id` integer NOT NULL,
	`mode` text DEFAULT 'incremental' NOT NULL,
	`status` text DEFAULT 'running' NOT NULL,
	`started_at` text NOT NULL,
	`completed_at` text DEFAULT '' NOT NULL,
	`records_read` integer DEFAULT 0 NOT NULL,
	`records_written` integer DEFAULT 0 NOT NULL,
	`cursor` text DEFAULT '{}' NOT NULL,
	`message` text DEFAULT '' NOT NULL,
	`triggered_by` text NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`connector_id`) REFERENCES `sync_connectors`(`id`) ON UPDATE no action ON DELETE no action
);
