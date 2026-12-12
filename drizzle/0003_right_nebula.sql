CREATE TABLE `organizationInvites` (
	`id` int AUTO_INCREMENT NOT NULL,
	`organizationId` int NOT NULL,
	`propertyId` int,
	`email` varchar(320) NOT NULL,
	`role` enum('group_admin','group_operations','property_manager','front_desk','housekeeping','procurement','finance','pos','viewer') NOT NULL DEFAULT 'viewer',
	`tokenHash` varchar(128) NOT NULL,
	`status` enum('pending','accepted','expired','revoked') NOT NULL DEFAULT 'pending',
	`expiresAt` timestamp NOT NULL,
	`invitedByUserId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `organizationInvites_id` PRIMARY KEY(`id`),
	CONSTRAINT `organizationInvites_tokenHash_unique` UNIQUE(`tokenHash`)
);
