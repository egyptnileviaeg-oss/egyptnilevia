-- Optional wide banner photo for destination pages; the card photo (heroAssetId) stays the fallback.
ALTER TABLE `destination` ADD COLUMN `bannerAssetId` VARCHAR(32) NULL;
ALTER TABLE `destination` ADD CONSTRAINT `destination_bannerAssetId_fkey` FOREIGN KEY (`bannerAssetId`) REFERENCES `media_asset`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
