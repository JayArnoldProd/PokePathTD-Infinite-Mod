CREATE TABLE `runners` (
	`owner` text PRIMARY KEY NOT NULL,
	`edition` text NOT NULL,
	`build` text NOT NULL,
	`ticket` text,
	`route` text,
	`wave` integer,
	`opened` integer,
	`receipt` text,
	`updated` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `runner_activity` ON `runners` (`updated`);--> statement-breakpoint
ALTER TABLE `scores` ADD `checked` integer DEFAULT 0 NOT NULL;