CREATE TABLE `reviews` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`author_id` text NOT NULL,
	`kind` text NOT NULL,
	`subject` text NOT NULL,
	`rating` integer NOT NULL,
	`display_name` text NOT NULL,
	`body` text NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `reviews_author_subject` ON `reviews` (`author_id`,`kind`,`subject`);--> statement-breakpoint
CREATE INDEX `reviews_subject_date` ON `reviews` (`kind`,`subject`,`updated_at`);