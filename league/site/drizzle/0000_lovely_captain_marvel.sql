CREATE TABLE `limits` (
	`bucket` text PRIMARY KEY NOT NULL,
	`start` integer NOT NULL,
	`count` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `limit_expiration` ON `limits` (`start`);--> statement-breakpoint
CREATE TABLE `scores` (
	`mode` text NOT NULL,
	`owner` text NOT NULL,
	`route` text NOT NULL,
	`alias` text NOT NULL,
	`platform` text NOT NULL,
	`wave` integer NOT NULL,
	`ms` integer NOT NULL,
	`recorded` integer NOT NULL,
	PRIMARY KEY(`mode`, `owner`, `route`)
);
--> statement-breakpoint
CREATE INDEX `route_rank` ON `scores` (`mode`,`route`,`wave`,`ms`);