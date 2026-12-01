-- DropIndex
DROP INDEX `support_ticket_customerId_idx` ON `support_ticket`;

-- AlterTable
ALTER TABLE `support_ticket` DROP COLUMN `messages`,
    ADD COLUMN `assignedToId` VARCHAR(32) NULL,
    ADD COLUMN `kind` VARCHAR(16) NOT NULL DEFAULT 'GENERAL',
    ADD COLUMN `lastMessageAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    ADD COLUMN `locale` VARCHAR(8) NOT NULL DEFAULT 'en',
    ADD COLUMN `reference` VARCHAR(20) NOT NULL;

-- CreateTable
CREATE TABLE `support_message` (
    `id` VARCHAR(32) NOT NULL,
    `ticketId` VARCHAR(32) NOT NULL,
    `authorId` VARCHAR(32) NULL,
    `fromStaff` BOOLEAN NOT NULL DEFAULT false,
    `body` TEXT NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `support_message_ticketId_createdAt_idx`(`ticketId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `support_ticket_reference_key` ON `support_ticket`(`reference`);

-- CreateIndex
CREATE INDEX `support_ticket_customerId_lastMessageAt_idx` ON `support_ticket`(`customerId`, `lastMessageAt`);

-- CreateIndex
CREATE INDEX `support_ticket_status_lastMessageAt_idx` ON `support_ticket`(`status`, `lastMessageAt`);

-- AddForeignKey
ALTER TABLE `support_ticket` ADD CONSTRAINT `support_ticket_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `user`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `support_ticket` ADD CONSTRAINT `support_ticket_bookingId_fkey` FOREIGN KEY (`bookingId`) REFERENCES `booking`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `support_message` ADD CONSTRAINT `support_message_ticketId_fkey` FOREIGN KEY (`ticketId`) REFERENCES `support_ticket`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;


-- Ticket kinds (D-044)
ALTER TABLE `support_ticket` ADD CONSTRAINT `support_ticket_kind_check` CHECK (`kind` IN ('GENERAL','BOOKING','CANCELLATION','DELETION'));
