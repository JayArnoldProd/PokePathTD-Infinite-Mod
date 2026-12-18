CREATE TABLE `campaigns` (
	`owner` text PRIMARY KEY NOT NULL,
	`edition` text NOT NULL,
	`revision` text NOT NULL,
	`unlock` integer NOT NULL,
	`state` text NOT NULL
);
