-- Automatic translation bookkeeping (D-070).
CREATE TABLE `translation_sync` (
    `id` VARCHAR(32) NOT NULL,
    `entityType` VARCHAR(20) NOT NULL,
    `entityId` VARCHAR(32) NOT NULL,
    `locale` VARCHAR(8) NOT NULL,
    `sourceHash` CHAR(16) NOT NULL,
    `targetHash` CHAR(16) NOT NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `translation_sync_entityType_entityId_locale_key`(`entityType`, `entityId`, `locale`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
