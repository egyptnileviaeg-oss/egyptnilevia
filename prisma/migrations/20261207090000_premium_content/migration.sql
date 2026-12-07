-- AlterTable
ALTER TABLE `article` ADD COLUMN `ogAssetId` VARCHAR(32) NULL;

-- AlterTable
ALTER TABLE `article_translation` ADD COLUMN `focusKeyword` VARCHAR(100) NULL,
    ADD COLUMN `canonicalUrl` VARCHAR(500) NULL,
    ADD COLUMN `noindex` BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `page` ADD COLUMN `galleryAssetIds` JSON NULL;

-- AddForeignKey
ALTER TABLE `article` ADD CONSTRAINT `article_ogAssetId_fkey` FOREIGN KEY (`ogAssetId`) REFERENCES `media_asset`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
