-- AlterTable
ALTER TABLE `category` ADD COLUMN `coverAssetId` VARCHAR(32) NULL,
    ADD COLUMN `status` ENUM('DRAFT', 'SCHEDULED', 'PUBLISHED', 'UNPUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'PUBLISHED';

-- AlterTable
ALTER TABLE `category_translation` ADD COLUMN `description` TEXT NULL;

-- AlterTable
ALTER TABLE `destination` ADD COLUMN `isFeatured` BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE `travel_guide` (
    `id` VARCHAR(32) NOT NULL,
    `destinationId` VARCHAR(32) NOT NULL,
    `status` ENUM('DRAFT', 'SCHEDULED', 'PUBLISHED', 'UNPUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `isFeatured` BOOLEAN NOT NULL DEFAULT false,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `ogAssetId` VARCHAR(32) NULL,
    `relatedProductIds` JSON NOT NULL,
    `relatedDestinationIds` JSON NOT NULL,
    `createdById` VARCHAR(32) NULL,
    `updatedById` VARCHAR(32) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `travel_guide_destinationId_key`(`destinationId`),
    INDEX `travel_guide_status_isFeatured_idx`(`status`, `isFeatured`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `travel_guide_translation` (
    `id` VARCHAR(32) NOT NULL,
    `guideId` VARCHAR(32) NOT NULL,
    `locale` VARCHAR(8) NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `slug` VARCHAR(200) NOT NULL,
    `excerpt` TEXT NULL,
    `intro` TEXT NULL,
    `sections` JSON NOT NULL,
    `seoTitle` VARCHAR(160) NULL,
    `seoDescription` VARCHAR(320) NULL,
    `canonicalUrl` VARCHAR(500) NULL,
    `noindex` BOOLEAN NOT NULL DEFAULT false,
    `status` ENUM('DRAFT', 'IN_PROGRESS', 'NEEDS_REVIEW', 'PUBLISHED') NOT NULL DEFAULT 'DRAFT',
    `publishedAt` DATETIME(3) NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `travel_guide_translation_status_publishedAt_idx`(`status`, `publishedAt`),
    UNIQUE INDEX `travel_guide_translation_guideId_locale_key`(`guideId`, `locale`),
    UNIQUE INDEX `travel_guide_translation_locale_slug_key`(`locale`, `slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `travel_guide_media` (
    `id` VARCHAR(32) NOT NULL,
    `guideId` VARCHAR(32) NOT NULL,
    `assetId` VARCHAR(32) NOT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `isCover` BOOLEAN NOT NULL DEFAULT false,
    `translations` JSON NOT NULL,

    INDEX `travel_guide_media_guideId_sortOrder_idx`(`guideId`, `sortOrder`),
    UNIQUE INDEX `travel_guide_media_guideId_assetId_key`(`guideId`, `assetId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `category` ADD CONSTRAINT `category_coverAssetId_fkey` FOREIGN KEY (`coverAssetId`) REFERENCES `media_asset`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `travel_guide` ADD CONSTRAINT `travel_guide_destinationId_fkey` FOREIGN KEY (`destinationId`) REFERENCES `destination`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `travel_guide` ADD CONSTRAINT `travel_guide_ogAssetId_fkey` FOREIGN KEY (`ogAssetId`) REFERENCES `media_asset`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `travel_guide_translation` ADD CONSTRAINT `travel_guide_translation_guideId_fkey` FOREIGN KEY (`guideId`) REFERENCES `travel_guide`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `travel_guide_media` ADD CONSTRAINT `travel_guide_media_guideId_fkey` FOREIGN KEY (`guideId`) REFERENCES `travel_guide`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `travel_guide_media` ADD CONSTRAINT `travel_guide_media_assetId_fkey` FOREIGN KEY (`assetId`) REFERENCES `media_asset`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;


-- Homepage: Travel Guide banner, placed right after "Where to go" on existing sites (a fresh database gets it from the seed).
UPDATE `homepage_section` s
  JOIN (SELECT `sortOrder` AS o FROM `homepage_section` WHERE `type` = 'destinations' ORDER BY `sortOrder` LIMIT 1) d
  SET s.`sortOrder` = s.`sortOrder` + 1
  WHERE s.`sortOrder` > d.o AND NOT EXISTS (SELECT 1 FROM (SELECT `id` FROM `homepage_section` WHERE `type` = 'travel_guide') x);
INSERT INTO `homepage_section` (`id`, `type`, `sortOrder`, `enabled`, `settings`, `translations`)
SELECT 'hs_travel_guide_banner', 'travel_guide', COALESCE((SELECT MAX(`sortOrder`) FROM `homepage_section` WHERE `type` = 'destinations'), 0) + 1, true, '{"limit":4}', '{"en":{"eyebrow":"Travel Guide","title":"Explore Egypt — Your Complete Travel Guide","body":"Discover the best places, learn local tips and plan your perfect trip with our city-by-city guide to Egypt.","linkLabel":"Explore the Travel Guide","status":"PUBLISHED"},"ar":{"eyebrow":"دليل السفر","title":"استكشف مصر: دليل السفر الكامل","body":"اكتشف أفضل الأماكن ونصائح السكان المحليين وخطط لرحلتك المثالية مع دليلنا لمدن مصر.","linkLabel":"استكشف دليل السفر","status":"PUBLISHED"},"ru":{"eyebrow":"Путеводитель","title":"Откройте Египет: полный путеводитель","body":"Лучшие места, советы местных и всё для идеальной поездки в нашем путеводителе по городам Египта.","linkLabel":"Открыть путеводитель","status":"PUBLISHED"},"it":{"eyebrow":"Guida di viaggio","title":"Esplora l''Egitto: la tua guida di viaggio completa","body":"Scopri i luoghi migliori, i consigli locali e pianifica il viaggio perfetto con la nostra guida dell''Egitto città per città.","linkLabel":"Esplora la guida di viaggio","status":"PUBLISHED"},"de":{"eyebrow":"Reiseführer","title":"Ägypten entdecken – Ihr kompletter Reiseführer","body":"Entdecken Sie die schönsten Orte, lokale Tipps und planen Sie Ihre perfekte Reise mit unserem Städteführer für Ägypten.","linkLabel":"Zum Reiseführer","status":"PUBLISHED"},"zh":{"eyebrow":"旅行指南","title":"探索埃及：您的完整旅行指南","body":"通过我们的埃及城市指南，发现最佳去处、当地贴士，规划完美旅程。","linkLabel":"浏览旅行指南","status":"PUBLISHED"},"es":{"eyebrow":"Guía de viaje","title":"Explora Egipto: tu guía de viaje completa","body":"Descubre los mejores lugares, consejos locales y planifica tu viaje perfecto con nuestra guía de Egipto ciudad por ciudad.","linkLabel":"Explorar la guía de viaje","status":"PUBLISHED"}}'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM `homepage_section` WHERE `type` = 'travel_guide')
  AND EXISTS (SELECT 1 FROM `homepage_section` WHERE `type` = 'destinations');
