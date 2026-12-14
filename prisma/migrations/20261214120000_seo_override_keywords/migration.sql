-- Search settings per page and language (D-071): keywords for editors and social preview texts.
ALTER TABLE `seo_override`
    ADD COLUMN `focusKeyword` VARCHAR(120) NULL,
    ADD COLUMN `secondaryKeywords` VARCHAR(500) NULL,
    ADD COLUMN `ogTitle` VARCHAR(160) NULL,
    ADD COLUMN `ogDescription` VARCHAR(320) NULL,
    ADD COLUMN `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);
