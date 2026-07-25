ALTER TABLE `procurement_consultations` ADD `evaluation_objective` text NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE `procurement_consultations` ADD `procedure_summary` text NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE `procurement_consultations` ADD `evaluation_highlights` text NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE `procurement_consultations` ADD `clarification_points` text NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE `procurement_consultations` ADD `provisional_recommendation` text NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE `procurement_consultations` ADD `report_status` text NOT NULL DEFAULT 'draft';
--> statement-breakpoint
ALTER TABLE `procurement_consultations` ADD `report_finalized_at` text NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE `procurement_criteria` ADD `category` text NOT NULL DEFAULT 'Critères techniques';
