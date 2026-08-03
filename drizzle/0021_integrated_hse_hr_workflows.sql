CREATE TABLE `integrated_hse_records` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `company_id` integer NOT NULL REFERENCES `companies`(`id`),
  `record_type` text NOT NULL, `code` text NOT NULL, `title` text NOT NULL,
  `site_id` integer REFERENCES `client_sites`(`id`), `zone_id` integer REFERENCES `hse_zones`(`id`),
  `process_id` integer REFERENCES `management_processes`(`id`), `department_id` integer REFERENCES `company_departments`(`id`),
  `activity_id` integer REFERENCES `hse_activities`(`id`), `asset_id` integer REFERENCES `maintenance_assets`(`id`),
  `critical_risk_id` integer REFERENCES `critical_risks`(`id`), `owner` text DEFAULT '' NOT NULL,
  `severity` text DEFAULT 'medium' NOT NULL, `status` text DEFAULT 'draft' NOT NULL,
  `due_date` text DEFAULT '' NOT NULL, `description` text DEFAULT '' NOT NULL,
  `requirements_json` text DEFAULT '{}' NOT NULL, `evidence` text DEFAULT '' NOT NULL,
  `created_by` text NOT NULL, `created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
  `updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `integrated_hse_records_company_code_idx` ON `integrated_hse_records` (`company_id`,`code`);
--> statement-breakpoint
CREATE INDEX `integrated_hse_records_company_type_idx` ON `integrated_hse_records` (`company_id`,`record_type`);
--> statement-breakpoint
CREATE TABLE `hr_profiles` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL, `company_id` integer NOT NULL REFERENCES `companies`(`id`),
  `employee_id` integer NOT NULL REFERENCES `employees`(`id`), `site_id` integer REFERENCES `client_sites`(`id`),
  `department_id` integer REFERENCES `company_departments`(`id`), `process_id` integer REFERENCES `management_processes`(`id`),
  `manager_employee_id` integer, `employment_status` text DEFAULT 'active' NOT NULL,
  `hire_date` text DEFAULT '' NOT NULL, `exit_date` text DEFAULT '' NOT NULL,
  `emergency_contact` text DEFAULT '' NOT NULL, `skills_summary` text DEFAULT '' NOT NULL,
  `medical_fitness` text DEFAULT 'not_assessed' NOT NULL,
  `created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL, `updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `hr_profiles_company_employee_idx` ON `hr_profiles` (`company_id`,`employee_id`);
--> statement-breakpoint
CREATE TABLE `hr_lifecycle_records` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL, `company_id` integer NOT NULL REFERENCES `companies`(`id`),
  `employee_id` integer REFERENCES `employees`(`id`), `record_type` text NOT NULL, `reference` text NOT NULL,
  `title` text NOT NULL, `status` text DEFAULT 'draft' NOT NULL, `owner` text DEFAULT '' NOT NULL,
  `start_date` text DEFAULT '' NOT NULL, `end_date` text DEFAULT '' NOT NULL, `expiry_date` text DEFAULT '' NOT NULL,
  `score` integer DEFAULT 0 NOT NULL, `details_json` text DEFAULT '{}' NOT NULL, `evidence` text DEFAULT '' NOT NULL,
  `created_by` text NOT NULL, `created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL, `updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `hr_lifecycle_company_reference_idx` ON `hr_lifecycle_records` (`company_id`,`reference`);
--> statement-breakpoint
CREATE INDEX `hr_lifecycle_company_type_idx` ON `hr_lifecycle_records` (`company_id`,`record_type`);
--> statement-breakpoint
CREATE TABLE `business_workflow_instances` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL, `company_id` integer NOT NULL REFERENCES `companies`(`id`),
  `target_type` text NOT NULL, `target_id` integer NOT NULL, `workflow_code` text NOT NULL,
  `current_step` text DEFAULT 'submitted' NOT NULL, `status` text DEFAULT 'open' NOT NULL,
  `assignee` text DEFAULT '' NOT NULL, `sla_due_at` text DEFAULT '' NOT NULL, `priority` text DEFAULT 'normal' NOT NULL,
  `created_by` text NOT NULL, `created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL, `updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `business_workflows_company_status_idx` ON `business_workflow_instances` (`company_id`,`status`);
--> statement-breakpoint
CREATE TABLE `business_workflow_history` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL, `company_id` integer NOT NULL REFERENCES `companies`(`id`),
  `workflow_instance_id` integer NOT NULL REFERENCES `business_workflow_instances`(`id`),
  `from_step` text DEFAULT '' NOT NULL, `to_step` text NOT NULL, `decision` text NOT NULL,
  `comment` text DEFAULT '' NOT NULL, `actor` text NOT NULL, `created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
INSERT OR IGNORE INTO `integrated_hse_records` (`company_id`,`record_type`,`code`,`title`,`site_id`,`owner`,`severity`,`status`,`description`,`requirements_json`,`created_by`)
SELECT c.id,'emergency_test','HSE-URG-001','Exercice d’urgence — collision engins',s.id,'Responsable HSE','high','planned','Tester alerte, balisage, secours et reprise maîtrisée','{"frequency":"semestrielle","evidence_required":true}','Système CRM'
FROM companies c JOIN client_sites s ON s.company_id=c.id WHERE c.external_key='tenant:mota-engil-sn' LIMIT 1;
--> statement-breakpoint
INSERT OR IGNORE INTO `integrated_hse_records` (`company_id`,`record_type`,`code`,`title`,`site_id`,`owner`,`severity`,`status`,`description`,`requirements_json`,`created_by`)
SELECT c.id,'inspection','HSE-INS-001','Inspection intégrée ROM Pad',s.id,'Superviseur Opérations','high','open','Inspection des voies piétonnes, interactions engins et contrôles critiques','{"checklist":"voies,communication,exclusion,transport","stop_work":true}','Système CRM'
FROM companies c JOIN client_sites s ON s.company_id=c.id WHERE c.external_key='tenant:mota-engil-sn' LIMIT 1;
