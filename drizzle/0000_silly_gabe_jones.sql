CREATE TABLE `tickets` (
	`ref` text PRIMARY KEY NOT NULL,
	`owner` integer NOT NULL,
	`day` text NOT NULL,
	`trip` text NOT NULL,
	`seat` integer NOT NULL,
	`state` text NOT NULL,
	`expires` integer NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `occupied` ON `tickets` (`day`,`trip`,`seat`) WHERE state IN ('held','paid');--> statement-breakpoint
CREATE UNIQUE INDEX `one_hold` ON `tickets` (`owner`) WHERE state='held';--> statement-breakpoint
CREATE TABLE `users` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`digest` text NOT NULL,
	`admin` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_digest_unique` ON `users` (`digest`);