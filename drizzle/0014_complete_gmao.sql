ALTER TABLE `maintenance_assets` ADD `parent_asset_id` integer;
--> statement-breakpoint
ALTER TABLE `maintenance_assets` ADD `functional_location` text NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE `maintenance_assets` ADD `criticality` text NOT NULL DEFAULT 'medium';
--> statement-breakpoint
ALTER TABLE `maintenance_assets` ADD `rfid_tag` text;
--> statement-breakpoint
CREATE UNIQUE INDEX `maintenance_assets_rfid_tag_unique` ON `maintenance_assets` (`rfid_tag`);
--> statement-breakpoint
ALTER TABLE `inventory_items` ADD `company_id` integer REFERENCES `companies`(`id`);
--> statement-breakpoint
ALTER TABLE `inventory_items` ADD `unit_cost_xof` integer NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE `inventory_items` ADD `reserved_quantity` integer NOT NULL DEFAULT 0;
--> statement-breakpoint
DROP INDEX `inventory_items_sku_unique`;
--> statement-breakpoint
CREATE UNIQUE INDEX `inventory_items_company_sku_idx` ON `inventory_items` (`company_id`,`sku`);
--> statement-breakpoint
ALTER TABLE `suppliers` ADD `company_id` integer REFERENCES `companies`(`id`);
--> statement-breakpoint
ALTER TABLE `purchase_orders` ADD `company_id` integer REFERENCES `companies`(`id`);
--> statement-breakpoint
ALTER TABLE `purchase_orders` ADD `inventory_item_id` integer REFERENCES `inventory_items`(`id`);
--> statement-breakpoint
ALTER TABLE `purchase_orders` ADD `requested_quantity` integer NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE `purchase_orders` ADD `received_quantity` integer NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE `purchase_orders` ADD `reorder_source` text NOT NULL DEFAULT 'manual';
--> statement-breakpoint
CREATE TABLE `maintenance_work_orders` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `company_id` integer NOT NULL REFERENCES `companies`(`id`),
  `asset_id` integer NOT NULL REFERENCES `maintenance_assets`(`id`),
  `reference` text NOT NULL,
  `work_type` text NOT NULL DEFAULT 'corrective',
  `status` text NOT NULL DEFAULT 'reported',
  `priority` text NOT NULL DEFAULT 'normal',
  `title` text NOT NULL,
  `description` text NOT NULL DEFAULT '',
  `assigned_to` text NOT NULL DEFAULT '',
  `due_date` text NOT NULL DEFAULT '',
  `reported_at` text NOT NULL,
  `acknowledged_at` text NOT NULL DEFAULT '',
  `started_at` text NOT NULL DEFAULT '',
  `restored_at` text NOT NULL DEFAULT '',
  `completed_at` text NOT NULL DEFAULT '',
  `failure_mode` text NOT NULL DEFAULT '',
  `root_cause` text NOT NULL DEFAULT '',
  `resolution` text NOT NULL DEFAULT '',
  `downtime_minutes` integer NOT NULL DEFAULT 0,
  `labor_minutes` integer NOT NULL DEFAULT 0,
  `labor_cost_xof` integer NOT NULL DEFAULT 0,
  `parts_cost_xof` integer NOT NULL DEFAULT 0,
  `external_cost_xof` integer NOT NULL DEFAULT 0,
  `created_by` text NOT NULL,
  `created_at` text NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE UNIQUE INDEX `maintenance_work_orders_reference_unique` ON `maintenance_work_orders` (`reference`);
--> statement-breakpoint
CREATE INDEX `maintenance_work_orders_company_status_idx` ON `maintenance_work_orders` (`company_id`,`status`);
--> statement-breakpoint
CREATE INDEX `maintenance_work_orders_asset_idx` ON `maintenance_work_orders` (`asset_id`);
--> statement-breakpoint
CREATE TABLE `asset_spare_parts` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `asset_id` integer NOT NULL REFERENCES `maintenance_assets`(`id`),
  `inventory_item_id` integer NOT NULL REFERENCES `inventory_items`(`id`),
  `recommended_quantity` integer NOT NULL DEFAULT 1,
  `criticality` text NOT NULL DEFAULT 'medium',
  `created_at` text NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE UNIQUE INDEX `asset_spare_parts_pair_idx` ON `asset_spare_parts` (`asset_id`,`inventory_item_id`);
--> statement-breakpoint
CREATE TABLE `maintenance_work_order_parts` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `work_order_id` integer NOT NULL REFERENCES `maintenance_work_orders`(`id`),
  `inventory_item_id` integer NOT NULL REFERENCES `inventory_items`(`id`),
  `quantity_planned` integer NOT NULL DEFAULT 0,
  `quantity_used` integer NOT NULL DEFAULT 0,
  `unit_cost_xof` integer NOT NULL DEFAULT 0,
  `created_at` text NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE UNIQUE INDEX `maintenance_work_order_parts_pair_idx` ON `maintenance_work_order_parts` (`work_order_id`,`inventory_item_id`);
--> statement-breakpoint
CREATE TABLE `inventory_movements` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `company_id` integer NOT NULL REFERENCES `companies`(`id`),
  `inventory_item_id` integer NOT NULL REFERENCES `inventory_items`(`id`),
  `work_order_id` integer REFERENCES `maintenance_work_orders`(`id`),
  `purchase_order_id` integer REFERENCES `purchase_orders`(`id`),
  `movement_type` text NOT NULL,
  `quantity` integer NOT NULL,
  `unit_cost_xof` integer NOT NULL DEFAULT 0,
  `reference` text NOT NULL DEFAULT '',
  `note` text NOT NULL DEFAULT '',
  `occurred_at` text NOT NULL,
  `actor` text NOT NULL,
  `created_at` text NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX `inventory_movements_company_item_idx` ON `inventory_movements` (`company_id`,`inventory_item_id`);
--> statement-breakpoint
CREATE TABLE `production_readings` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `company_id` integer NOT NULL REFERENCES `companies`(`id`),
  `asset_id` integer NOT NULL REFERENCES `maintenance_assets`(`id`),
  `period_start` text NOT NULL,
  `period_end` text NOT NULL,
  `planned_minutes` integer NOT NULL DEFAULT 0,
  `downtime_minutes` integer NOT NULL DEFAULT 0,
  `total_units` integer NOT NULL DEFAULT 0,
  `good_units` integer NOT NULL DEFAULT 0,
  `ideal_cycle_seconds` integer NOT NULL DEFAULT 0,
  `created_by` text NOT NULL,
  `created_at` text NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX `production_readings_company_asset_idx` ON `production_readings` (`company_id`,`asset_id`);
--> statement-breakpoint
CREATE TABLE `iot_devices` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `company_id` integer NOT NULL REFERENCES `companies`(`id`),
  `asset_id` integer NOT NULL REFERENCES `maintenance_assets`(`id`),
  `code` text NOT NULL,
  `name` text NOT NULL,
  `device_type` text NOT NULL DEFAULT 'sensor',
  `status` text NOT NULL DEFAULT 'active',
  `metric` text NOT NULL,
  `unit` text NOT NULL DEFAULT '',
  `threshold_min` text NOT NULL DEFAULT '',
  `threshold_max` text NOT NULL DEFAULT '',
  `secret_hash` text NOT NULL,
  `last_seen_at` text NOT NULL DEFAULT '',
  `created_at` text NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE UNIQUE INDEX `iot_devices_code_unique` ON `iot_devices` (`code`);
--> statement-breakpoint
CREATE INDEX `iot_devices_company_asset_idx` ON `iot_devices` (`company_id`,`asset_id`);
--> statement-breakpoint
CREATE TABLE `iot_readings` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `device_id` integer NOT NULL REFERENCES `iot_devices`(`id`),
  `asset_id` integer NOT NULL REFERENCES `maintenance_assets`(`id`),
  `metric` text NOT NULL,
  `value` text NOT NULL,
  `unit` text NOT NULL DEFAULT '',
  `source` text NOT NULL DEFAULT 'device',
  `captured_at` text NOT NULL,
  `created_at` text NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX `iot_readings_device_captured_idx` ON `iot_readings` (`device_id`,`captured_at`);
