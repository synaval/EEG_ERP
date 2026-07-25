ALTER TABLE `suppliers` ADD `supplier_type` text NOT NULL DEFAULT 'supplier';
--> statement-breakpoint
ALTER TABLE `suppliers` ADD `category` text NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE `suppliers` ADD `scope` text NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE `suppliers` ADD `qualification_status` text NOT NULL DEFAULT 'pending';
--> statement-breakpoint
ALTER TABLE `suppliers` ADD `risk_level` text NOT NULL DEFAULT 'not_assessed';
--> statement-breakpoint
ALTER TABLE `suppliers` ADD `average_score` integer NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE `suppliers` ADD `last_evaluation_at` text NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE `suppliers` ADD `next_evaluation_at` text NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE `suppliers` ADD `requirements_acknowledged_at` text NOT NULL DEFAULT '';
--> statement-breakpoint
CREATE TABLE `procurement_policies` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `company_id` integer NOT NULL REFERENCES `companies`(`id`),
  `high_value_threshold_xof` integer NOT NULL DEFAULT 0,
  `default_technical_weight` integer NOT NULL DEFAULT 70,
  `default_financial_weight` integer NOT NULL DEFAULT 30,
  `low_evaluator_count` integer NOT NULL DEFAULT 2,
  `high_evaluator_count` integer NOT NULL DEFAULT 3,
  `review_period_months` integer NOT NULL DEFAULT 12,
  `created_by` text NOT NULL,
  `updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `procurement_policies_company_idx` ON `procurement_policies` (`company_id`);
--> statement-breakpoint
CREATE TABLE `procurement_consultations` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `company_id` integer NOT NULL REFERENCES `companies`(`id`),
  `reference` text NOT NULL,
  `method` text NOT NULL DEFAULT 'DRP',
  `title` text NOT NULL,
  `scope` text NOT NULL,
  `specifications` text NOT NULL,
  `estimated_amount_xof` integer NOT NULL DEFAULT 0,
  `technical_weight` integer NOT NULL DEFAULT 70,
  `financial_weight` integer NOT NULL DEFAULT 30,
  `required_evaluator_count` integer NOT NULL DEFAULT 2,
  `status` text NOT NULL DEFAULT 'draft',
  `submission_deadline` text NOT NULL DEFAULT '',
  `awarded_bid_id` integer,
  `award_decision` text NOT NULL DEFAULT '',
  `created_by` text NOT NULL,
  `created_at` text NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE UNIQUE INDEX `procurement_consultations_reference_unique` ON `procurement_consultations` (`reference`);
--> statement-breakpoint
CREATE INDEX `procurement_consultations_company_status_idx` ON `procurement_consultations` (`company_id`,`status`);
--> statement-breakpoint
ALTER TABLE `purchase_orders` ADD `procurement_consultation_id` integer REFERENCES `procurement_consultations`(`id`);
--> statement-breakpoint
ALTER TABLE `purchase_orders` ADD `order_type` text NOT NULL DEFAULT 'product';
--> statement-breakpoint
ALTER TABLE `purchase_orders` ADD `specifications` text NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE `purchase_orders` ADD `acceptance_criteria` text NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE `purchase_orders` ADD `requirements_communicated_at` text NOT NULL DEFAULT '';
--> statement-breakpoint
CREATE TABLE `procurement_criteria` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `company_id` integer NOT NULL REFERENCES `companies`(`id`),
  `consultation_id` integer NOT NULL REFERENCES `procurement_consultations`(`id`),
  `axis` text NOT NULL,
  `label` text NOT NULL,
  `description` text NOT NULL DEFAULT '',
  `weight` integer NOT NULL DEFAULT 0,
  `required` integer NOT NULL DEFAULT true,
  `sort_order` integer NOT NULL DEFAULT 0,
  `created_at` text NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX `procurement_criteria_consultation_idx` ON `procurement_criteria` (`consultation_id`,`axis`);
--> statement-breakpoint
CREATE TABLE `procurement_bids` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `company_id` integer NOT NULL REFERENCES `companies`(`id`),
  `consultation_id` integer NOT NULL REFERENCES `procurement_consultations`(`id`),
  `supplier_id` integer NOT NULL REFERENCES `suppliers`(`id`),
  `offer_reference` text NOT NULL DEFAULT '',
  `amount_xof` integer NOT NULL DEFAULT 0,
  `status` text NOT NULL DEFAULT 'submitted',
  `submitted_at` text NOT NULL,
  `technical_average` integer NOT NULL DEFAULT 0,
  `financial_average` integer NOT NULL DEFAULT 0,
  `weighted_score` integer NOT NULL DEFAULT 0,
  `evaluation_count` integer NOT NULL DEFAULT 0,
  `decision_note` text NOT NULL DEFAULT '',
  `created_at` text NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE UNIQUE INDEX `procurement_bids_consultation_supplier_idx` ON `procurement_bids` (`consultation_id`,`supplier_id`);
--> statement-breakpoint
CREATE INDEX `procurement_bids_company_idx` ON `procurement_bids` (`company_id`);
--> statement-breakpoint
CREATE TABLE `procurement_evaluations` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `company_id` integer NOT NULL REFERENCES `companies`(`id`),
  `consultation_id` integer NOT NULL REFERENCES `procurement_consultations`(`id`),
  `bid_id` integer NOT NULL REFERENCES `procurement_bids`(`id`),
  `evaluator_email` text NOT NULL,
  `evaluator_name` text NOT NULL,
  `technical_score` integer NOT NULL DEFAULT 0,
  `financial_score` integer NOT NULL DEFAULT 0,
  `weighted_score` integer NOT NULL DEFAULT 0,
  `recommendation` text NOT NULL DEFAULT 'qualified',
  `comment` text NOT NULL DEFAULT '',
  `created_at` text NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `procurement_evaluations_bid_evaluator_idx` ON `procurement_evaluations` (`bid_id`,`evaluator_email`);
--> statement-breakpoint
CREATE INDEX `procurement_evaluations_company_idx` ON `procurement_evaluations` (`company_id`);
--> statement-breakpoint
CREATE TABLE `procurement_evaluation_scores` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `company_id` integer NOT NULL REFERENCES `companies`(`id`),
  `evaluation_id` integer NOT NULL REFERENCES `procurement_evaluations`(`id`),
  `criterion_id` integer NOT NULL REFERENCES `procurement_criteria`(`id`),
  `score` integer NOT NULL DEFAULT 0,
  `comment` text NOT NULL DEFAULT '',
  `created_at` text NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE UNIQUE INDEX `procurement_evaluation_scores_pair_idx` ON `procurement_evaluation_scores` (`evaluation_id`,`criterion_id`);
--> statement-breakpoint
CREATE TABLE `supplier_risk_assessments` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `company_id` integer NOT NULL REFERENCES `companies`(`id`),
  `supplier_id` integer NOT NULL REFERENCES `suppliers`(`id`),
  `scope` text NOT NULL,
  `risk_category` text NOT NULL,
  `likelihood` integer NOT NULL DEFAULT 1,
  `impact` integer NOT NULL DEFAULT 1,
  `risk_score` integer NOT NULL DEFAULT 1,
  `controls` text NOT NULL DEFAULT '',
  `residual_likelihood` integer NOT NULL DEFAULT 1,
  `residual_impact` integer NOT NULL DEFAULT 1,
  `residual_score` integer NOT NULL DEFAULT 1,
  `owner` text NOT NULL DEFAULT '',
  `review_date` text NOT NULL DEFAULT '',
  `status` text NOT NULL DEFAULT 'open',
  `created_by` text NOT NULL,
  `created_at` text NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX `supplier_risks_company_supplier_idx` ON `supplier_risk_assessments` (`company_id`,`supplier_id`);
--> statement-breakpoint
CREATE TABLE `supplier_performance_reviews` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `company_id` integer NOT NULL REFERENCES `companies`(`id`),
  `supplier_id` integer NOT NULL REFERENCES `suppliers`(`id`),
  `period` text NOT NULL,
  `quality_score` integer NOT NULL DEFAULT 0,
  `delivery_score` integer NOT NULL DEFAULT 0,
  `service_score` integer NOT NULL DEFAULT 0,
  `compliance_score` integer NOT NULL DEFAULT 0,
  `hse_score` integer NOT NULL DEFAULT 0,
  `overall_score` integer NOT NULL DEFAULT 0,
  `decision` text NOT NULL,
  `observations` text NOT NULL DEFAULT '',
  `improvement_plan` text NOT NULL DEFAULT '',
  `next_review_at` text NOT NULL DEFAULT '',
  `evaluated_by` text NOT NULL,
  `created_at` text NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX `supplier_reviews_company_supplier_idx` ON `supplier_performance_reviews` (`company_id`,`supplier_id`);
--> statement-breakpoint
CREATE TABLE `supplier_conformity_checks` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `company_id` integer NOT NULL REFERENCES `companies`(`id`),
  `supplier_id` integer NOT NULL REFERENCES `suppliers`(`id`),
  `purchase_order_id` integer REFERENCES `purchase_orders`(`id`),
  `check_type` text NOT NULL DEFAULT 'delivery',
  `criteria` text NOT NULL,
  `conformity_status` text NOT NULL,
  `observations` text NOT NULL DEFAULT '',
  `nonconformity_action` text NOT NULL DEFAULT '',
  `inspector` text NOT NULL,
  `check_date` text NOT NULL,
  `created_at` text NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX `supplier_checks_company_supplier_idx` ON `supplier_conformity_checks` (`company_id`,`supplier_id`);
--> statement-breakpoint
CREATE TABLE `supplier_requirement_communications` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `company_id` integer NOT NULL REFERENCES `companies`(`id`),
  `supplier_id` integer NOT NULL REFERENCES `suppliers`(`id`),
  `consultation_id` integer REFERENCES `procurement_consultations`(`id`),
  `purchase_order_id` integer REFERENCES `purchase_orders`(`id`),
  `subject` text NOT NULL,
  `requirements` text NOT NULL,
  `channel` text NOT NULL DEFAULT 'email',
  `recipient` text NOT NULL,
  `status` text NOT NULL DEFAULT 'sent',
  `communicated_at` text NOT NULL,
  `acknowledged_at` text NOT NULL DEFAULT '',
  `created_by` text NOT NULL,
  `created_at` text NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX `supplier_requirements_company_supplier_idx` ON `supplier_requirement_communications` (`company_id`,`supplier_id`);
--> statement-breakpoint
CREATE TABLE `procurement_evidence_records` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `company_id` integer NOT NULL REFERENCES `companies`(`id`),
  `entity_type` text NOT NULL DEFAULT 'supplier',
  `entity_id` integer NOT NULL DEFAULT 0,
  `record_type` text NOT NULL,
  `title` text NOT NULL,
  `document_reference` text NOT NULL DEFAULT '',
  `retention_until` text NOT NULL DEFAULT '',
  `status` text NOT NULL DEFAULT 'valid',
  `created_by` text NOT NULL,
  `created_at` text NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX `procurement_evidence_company_idx` ON `procurement_evidence_records` (`company_id`,`record_type`);
