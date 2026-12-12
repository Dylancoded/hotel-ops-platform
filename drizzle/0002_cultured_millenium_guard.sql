CREATE TABLE `folioLines` (
	`id` int AUTO_INCREMENT NOT NULL,
	`organizationId` int NOT NULL,
	`propertyId` int NOT NULL,
	`folioId` int NOT NULL,
	`category` varchar(80) NOT NULL,
	`description` varchar(240) NOT NULL,
	`quantity` decimal(12,2) NOT NULL DEFAULT '1.00',
	`amount` decimal(12,2) NOT NULL,
	`postedByUserId` int NOT NULL,
	`postedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `folioLines_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `goodsReceipts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`organizationId` int NOT NULL,
	`propertyId` int NOT NULL,
	`purchaseOrderId` int NOT NULL,
	`receivedByUserId` int NOT NULL,
	`reference` varchar(96),
	`status` enum('draft','posted','void') NOT NULL DEFAULT 'posted',
	`receivedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `goodsReceipts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `guestProfiles` (
	`id` int AUTO_INCREMENT NOT NULL,
	`organizationId` int NOT NULL,
	`propertyId` int,
	`firstName` varchar(80) NOT NULL,
	`lastName` varchar(80) NOT NULL,
	`email` varchar(320),
	`phone` varchar(40),
	`preferences` text,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `guestProfiles_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `housekeepingTasks` (
	`id` int AUTO_INCREMENT NOT NULL,
	`organizationId` int NOT NULL,
	`propertyId` int NOT NULL,
	`roomId` int NOT NULL,
	`assignedToUserId` int,
	`taskType` enum('cleaning','inspection','turndown','maintenance') NOT NULL DEFAULT 'cleaning',
	`status` enum('queued','in_progress','completed','blocked') NOT NULL DEFAULT 'queued',
	`priority` enum('low','normal','high','urgent') NOT NULL DEFAULT 'normal',
	`notes` text,
	`dueAt` timestamp,
	`completedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `housekeepingTasks_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `inventoryMovements` (
	`id` int AUTO_INCREMENT NOT NULL,
	`organizationId` int NOT NULL,
	`propertyId` int NOT NULL,
	`inventoryItemId` int NOT NULL,
	`fromPropertyId` int,
	`toPropertyId` int,
	`movementType` enum('receipt','issue','transfer_in','transfer_out','adjustment') NOT NULL,
	`quantity` decimal(12,2) NOT NULL,
	`reference` varchar(96),
	`createdByUserId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `inventoryMovements_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `posProducts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`organizationId` int NOT NULL,
	`propertyId` int NOT NULL,
	`outlet` varchar(80) NOT NULL,
	`sku` varchar(48) NOT NULL,
	`name` varchar(180) NOT NULL,
	`category` varchar(80) NOT NULL,
	`price` decimal(12,2) NOT NULL,
	`active` int NOT NULL DEFAULT 1,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `posProducts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `posSaleItems` (
	`id` int AUTO_INCREMENT NOT NULL,
	`saleId` int NOT NULL,
	`productId` int,
	`name` varchar(180) NOT NULL,
	`quantity` decimal(12,2) NOT NULL DEFAULT '1.00',
	`unitPrice` decimal(12,2) NOT NULL,
	`lineTotal` decimal(12,2) NOT NULL,
	CONSTRAINT `posSaleItems_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `posSales` (
	`id` int AUTO_INCREMENT NOT NULL,
	`organizationId` int NOT NULL,
	`propertyId` int NOT NULL,
	`outlet` varchar(80) NOT NULL,
	`receiptNumber` varchar(48) NOT NULL,
	`status` enum('open','paid','void') NOT NULL DEFAULT 'open',
	`paymentMethod` enum('cash','card','mobile_money','room_charge','other'),
	`subtotal` decimal(12,2) NOT NULL DEFAULT '0.00',
	`total` decimal(12,2) NOT NULL DEFAULT '0.00',
	`createdByUserId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`paidAt` timestamp,
	CONSTRAINT `posSales_id` PRIMARY KEY(`id`),
	CONSTRAINT `posSales_receiptNumber_unique` UNIQUE(`receiptNumber`)
);
--> statement-breakpoint
CREATE TABLE `purchaseRequests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`organizationId` int NOT NULL,
	`propertyId` int NOT NULL,
	`requestedByUserId` int NOT NULL,
	`itemName` varchar(180) NOT NULL,
	`quantity` decimal(12,2) NOT NULL DEFAULT '1.00',
	`unit` varchar(24) NOT NULL DEFAULT 'unit',
	`reason` varchar(240),
	`status` enum('draft','submitted','approved','rejected','converted') NOT NULL DEFAULT 'submitted',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `purchaseRequests_id` PRIMARY KEY(`id`)
);
