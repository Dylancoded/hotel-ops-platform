ALTER TABLE `organizations` MODIFY COLUMN `currency` varchar(3) NOT NULL DEFAULT 'KES';--> statement-breakpoint
UPDATE `organizations` SET `currency` = 'KES';--> statement-breakpoint
ALTER TABLE `properties` MODIFY COLUMN `currency` varchar(3) NOT NULL DEFAULT 'KES';--> statement-breakpoint
UPDATE `properties` SET `currency` = 'KES';