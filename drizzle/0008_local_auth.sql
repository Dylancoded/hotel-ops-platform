CREATE TABLE `systemSettings` (
	`id` int NOT NULL,
	`setupComplete` int NOT NULL DEFAULT 0,
	CONSTRAINT `systemSettings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `users` ADD `username` varchar(64);--> statement-breakpoint
ALTER TABLE `users` ADD CONSTRAINT `users_username_unique` UNIQUE(`username`);--> statement-breakpoint
INSERT INTO `systemSettings` (`id`, `setupComplete`) VALUES (1, 0);