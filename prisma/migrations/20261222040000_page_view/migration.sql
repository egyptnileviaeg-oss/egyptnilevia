-- Website analytics (D-073). Safe to run twice: Hostinger PR previews migrate the live database.
CREATE TABLE IF NOT EXISTS `page_view` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `viewKey` CHAR(36) NOT NULL,
    `at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `day` DATE NOT NULL,
    `pageKey` VARCHAR(80) NOT NULL,
    `pageType` VARCHAR(16) NOT NULL,
    `contentId` VARCHAR(64) NULL,
    `title` VARCHAR(200) NOT NULL,
    `path` VARCHAR(300) NOT NULL,
    `locale` VARCHAR(8) NOT NULL,
    `visitorId` CHAR(24) NOT NULL,
    `sessionId` CHAR(24) NOT NULL,
    `isEntry` BOOLEAN NOT NULL DEFAULT false,
    `isNewVisitor` BOOLEAN NOT NULL DEFAULT false,
    `source` VARCHAR(12) NOT NULL,
    `referrerHost` VARCHAR(120) NULL,
    `device` VARCHAR(8) NOT NULL,
    `browser` VARCHAR(16) NOT NULL,
    `engagedSeconds` INTEGER NULL,

    UNIQUE INDEX `page_view_viewKey_key`(`viewKey`),
    INDEX `page_view_day_pageType_idx`(`day`, `pageType`),
    INDEX `page_view_pageKey_day_idx`(`pageKey`, `day`),
    INDEX `page_view_visitorId_day_pageKey_idx`(`visitorId`, `day`, `pageKey`),
    INDEX `page_view_sessionId_idx`(`sessionId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Existing roles keep their own edits; these three get the new permission (Super Administrator has "*").
INSERT IGNORE INTO `role_permission` (`roleId`, `permission`)
SELECT `id`, 'analytics:view' FROM `role` WHERE `key` IN ('admin', 'marketing_manager', 'read_only');
