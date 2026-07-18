ALTER TABLE `interventions` ADD `control_due_at` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `interventions` ADD `auto_scheduled` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `interventions` ADD `schedule_origin` text DEFAULT 'manual' NOT NULL;--> statement-breakpoint
ALTER TABLE `interventions` ADD `recurrence_key` text;--> statement-breakpoint
ALTER TABLE `interventions` ADD `source_inspection_run_id` integer;--> statement-breakpoint
CREATE UNIQUE INDEX `interventions_recurrence_key_unique` ON `interventions` (`recurrence_key`);--> statement-breakpoint
ALTER TABLE `maintenance_assets` ADD `regulatory_required` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `maintenance_assets` ADD `auto_reschedule` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `maintenance_assets` ADD `reminder_days_before` integer DEFAULT 30 NOT NULL;--> statement-breakpoint
ALTER TABLE `notifications` ADD `dedupe_key` text;--> statement-breakpoint
CREATE UNIQUE INDEX `notifications_dedupe_key_unique` ON `notifications` (`dedupe_key`);
--> statement-breakpoint
UPDATE `maintenance_assets`
SET `regulatory_required` = true,
    `auto_reschedule` = true
WHERE `maintenance_plan` = 'regulatory'
   OR EXISTS (
     SELECT 1
     FROM `asset_type_template_links` l
     WHERE l.`asset_type_id` = `maintenance_assets`.`asset_type_id`
       AND l.`required` = true
   );
--> statement-breakpoint
UPDATE `maintenance_assets`
SET `next_control_at` = CASE
  WHEN `last_control_at` <> '' THEN datetime(`last_control_at`, '+' || `control_frequency_months` || ' months')
  WHEN `next_maintenance` <> '' THEN `next_maintenance`
  ELSE date('now')
END
WHERE `regulatory_required` = true
  AND `auto_reschedule` = true
  AND `next_control_at` = ''
  AND `status` <> 'archived';
--> statement-breakpoint
UPDATE `asset_maintenance_plans`
SET `next_due_date` = (
  SELECT a.`next_control_at`
  FROM `maintenance_assets` a
  WHERE a.`id` = `asset_maintenance_plans`.`asset_id`
),
`interval_value` = (
  SELECT a.`control_frequency_months`
  FROM `maintenance_assets` a
  WHERE a.`id` = `asset_maintenance_plans`.`asset_id`
),
`interval_unit` = 'months'
WHERE `trigger_type` = 'time'
  AND `active` = true
  AND EXISTS (
    SELECT 1 FROM `maintenance_assets` a
    WHERE a.`id` = `asset_maintenance_plans`.`asset_id`
      AND a.`regulatory_required` = true
      AND a.`auto_reschedule` = true
  );
--> statement-breakpoint
INSERT INTO `asset_maintenance_plans` (
  `asset_id`, `name`, `trigger_type`, `interval_value`, `interval_unit`,
  `next_due_date`, `template_id`, `active`
)
SELECT a.`id`, 'Contrôle réglementaire · ' || a.`name`, 'time',
  a.`control_frequency_months`, 'months', a.`next_control_at`,
  (
    SELECT l.`template_id`
    FROM `asset_type_template_links` l
    WHERE l.`asset_type_id` = a.`asset_type_id`
    ORDER BY l.`required` DESC, l.`id`
    LIMIT 1
  ), true
FROM `maintenance_assets` a
WHERE a.`regulatory_required` = true
  AND a.`auto_reschedule` = true
  AND NOT EXISTS (
    SELECT 1 FROM `asset_maintenance_plans` p
    WHERE p.`asset_id` = a.`id` AND p.`trigger_type` = 'time' AND p.`active` = true
  );
--> statement-breakpoint
INSERT OR IGNORE INTO `interventions` (
  `company_id`, `client_id`, `site_id`, `asset_id`, `title`, `intervention_type`,
  `status`, `priority`, `technician`, `scheduled_at`, `control_due_at`,
  `auto_scheduled`, `schedule_origin`, `recurrence_key`, `site`, `report`
)
SELECT a.`company_id`, a.`client_id`, a.`site_id`, a.`id`,
  'Contrôle réglementaire · ' || a.`name`, 'vgp', 'planned',
  CASE WHEN date(a.`next_control_at`) <= date('now') THEN 'high' ELSE 'normal' END,
  '', substr(a.`next_control_at`, 1, 10) || 'T08:00:00.000Z', a.`next_control_at`,
  true, 'initial_setup', 'asset:' || a.`id` || ':' || substr(a.`next_control_at`, 1, 10),
  COALESCE(NULLIF(s.`name`, ''), a.`location`),
  'Intervention générée automatiquement par l’échéancier réglementaire EEG.'
FROM `maintenance_assets` a
LEFT JOIN `client_sites` s ON s.`id` = a.`site_id`
WHERE a.`regulatory_required` = true
  AND a.`auto_reschedule` = true
  AND a.`next_control_at` <> ''
  AND a.`status` <> 'archived';
--> statement-breakpoint
INSERT INTO `asset_actions` (
  `asset_id`, `action_type`, `title`, `description`, `status`, `priority`,
  `due_date`, `source_type`, `source_id`
)
SELECT i.`asset_id`, 'inspection', 'Contrôle réglementaire programmé',
  i.`title`, 'open', i.`priority`, substr(i.`control_due_at`, 1, 10),
  'regulatory_schedule', i.`id`
FROM `interventions` i
WHERE i.`auto_scheduled` = true
  AND i.`schedule_origin` = 'initial_setup'
  AND NOT EXISTS (
    SELECT 1 FROM `asset_actions` a
    WHERE a.`source_type` = 'regulatory_schedule' AND a.`source_id` = i.`id`
  );
--> statement-breakpoint
INSERT OR IGNORE INTO `notifications` (
  `user_email`, `title`, `message`, `type`, `entity_type`, `dedupe_key`
)
SELECT e.`email`, 'Échéancier réglementaire activé',
  'Les prochains contrôles des équipements réglementés sont désormais reprogrammés automatiquement.',
  'maintenance', 'asset_schedule', 'regulatory-scheduler-enabled:' || e.`email`
FROM (
  SELECT 'exploit.engin@gmail.com' AS `email`
  UNION ALL SELECT 'nordikperform@gmail.com'
) e;
