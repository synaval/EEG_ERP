ALTER TABLE `ai_conversations` ADD `company_id` integer REFERENCES `companies`(`id`);
--> statement-breakpoint
CREATE INDEX `ai_conversations_company_user_idx`
ON `ai_conversations` (`company_id`, `user_email`);
--> statement-breakpoint
ALTER TABLE `notifications` ADD `company_id` integer REFERENCES `companies`(`id`);
--> statement-breakpoint
CREATE INDEX `notifications_company_user_idx`
ON `notifications` (`company_id`, `user_email`);
