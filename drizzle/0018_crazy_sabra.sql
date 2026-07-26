ALTER TABLE `documents` ADD `source_document_id` integer;
--> statement-breakpoint
CREATE UNIQUE INDEX `documents_source_document_idx` ON `documents` (`source_document_id`);
