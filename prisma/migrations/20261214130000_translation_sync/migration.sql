-- Automatic translation bookkeeping (D-071).
-- IF NOT EXISTS: an earlier preview build created this table under the old name 20261214120000_translation_sync.
CREATE TABLE IF NOT EXISTS `translation_sync` (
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
