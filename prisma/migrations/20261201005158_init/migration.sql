-- CreateTable
CREATE TABLE `user` (
    `id` VARCHAR(32) NOT NULL,
    `kind` ENUM('CUSTOMER', 'STAFF') NOT NULL DEFAULT 'CUSTOMER',
    `email` VARCHAR(254) NOT NULL,
    `emailVerified` BOOLEAN NOT NULL DEFAULT false,
    `name` VARCHAR(120) NOT NULL,
    `image` VARCHAR(500) NULL,
    `status` ENUM('ACTIVE', 'SUSPENDED') NOT NULL DEFAULT 'ACTIVE',
    `preferredLocale` VARCHAR(8) NOT NULL DEFAULT 'en',
    `twoFactorEnabled` BOOLEAN NOT NULL DEFAULT false,
    `deletedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `user_email_key`(`email`),
    INDEX `user_kind_status_idx`(`kind`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `session` (
    `id` VARCHAR(64) NOT NULL,
    `userId` VARCHAR(32) NOT NULL,
    `token` VARCHAR(255) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `ipAddress` VARCHAR(64) NULL,
    `userAgent` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `session_token_key`(`token`),
    INDEX `session_userId_idx`(`userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `account` (
    `id` VARCHAR(64) NOT NULL,
    `userId` VARCHAR(32) NOT NULL,
    `accountId` VARCHAR(255) NOT NULL,
    `providerId` VARCHAR(64) NOT NULL,
    `accessToken` TEXT NULL,
    `refreshToken` TEXT NULL,
    `idToken` TEXT NULL,
    `accessTokenExpiresAt` DATETIME(3) NULL,
    `refreshTokenExpiresAt` DATETIME(3) NULL,
    `scope` TEXT NULL,
    `password` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `account_userId_idx`(`userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `verification` (
    `id` VARCHAR(64) NOT NULL,
    `identifier` VARCHAR(255) NOT NULL,
    `value` TEXT NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `verification_identifier_idx`(`identifier`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `two_factor` (
    `id` VARCHAR(64) NOT NULL,
    `userId` VARCHAR(32) NOT NULL,
    `secret` TEXT NOT NULL,
    `backupCodes` TEXT NOT NULL,
    `verified` BOOLEAN NOT NULL DEFAULT true,
    `failedVerificationCount` INTEGER NOT NULL DEFAULT 0,
    `lockedUntil` DATETIME(3) NULL,

    INDEX `two_factor_userId_idx`(`userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `rate_limit` (
    `id` VARCHAR(64) NOT NULL,
    `key` VARCHAR(255) NOT NULL,
    `count` INTEGER NOT NULL,
    `lastRequest` BIGINT NOT NULL,

    UNIQUE INDEX `rate_limit_key_key`(`key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `customer_profile` (
    `userId` VARCHAR(32) NOT NULL,
    `phone` VARCHAR(40) NULL,
    `country` CHAR(2) NULL,
    `dateOfBirth` DATE NULL,
    `marketingConsentAt` DATETIME(3) NULL,
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`userId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `staff_profile` (
    `userId` VARCHAR(32) NOT NULL,
    `jobTitle` VARCHAR(120) NULL,
    `phone` VARCHAR(40) NULL,
    `invitedById` VARCHAR(32) NULL,
    `suspendedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`userId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `role` (
    `id` VARCHAR(32) NOT NULL,
    `key` VARCHAR(64) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `description` TEXT NULL,
    `isSystem` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `role_key_key`(`key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `role_permission` (
    `roleId` VARCHAR(32) NOT NULL,
    `permission` VARCHAR(64) NOT NULL,

    PRIMARY KEY (`roleId`, `permission`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `staff_role` (
    `staffId` VARCHAR(32) NOT NULL,
    `roleId` VARCHAR(32) NOT NULL,

    INDEX `staff_role_roleId_idx`(`roleId`),
    PRIMARY KEY (`staffId`, `roleId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `staff_invitation` (
    `id` VARCHAR(32) NOT NULL,
    `email` VARCHAR(254) NOT NULL,
    `name` VARCHAR(120) NULL,
    `roleIds` JSON NOT NULL,
    `tokenHash` CHAR(64) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `acceptedAt` DATETIME(3) NULL,
    `revokedAt` DATETIME(3) NULL,
    `invitedById` VARCHAR(32) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `staff_invitation_tokenHash_key`(`tokenHash`),
    INDEX `staff_invitation_email_idx`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `login_event` (
    `id` VARCHAR(32) NOT NULL,
    `userId` VARCHAR(32) NULL,
    `email` VARCHAR(254) NOT NULL,
    `success` BOOLEAN NOT NULL,
    `reason` VARCHAR(64) NULL,
    `ipAddress` VARCHAR(64) NULL,
    `userAgent` TEXT NULL,
    `at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `login_event_userId_at_idx`(`userId`, `at`),
    INDEX `login_event_email_at_idx`(`email`, `at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `audit_log` (
    `id` VARCHAR(32) NOT NULL,
    `actorId` VARCHAR(32) NULL,
    `action` VARCHAR(64) NOT NULL,
    `entityType` VARCHAR(64) NOT NULL,
    `entityId` VARCHAR(64) NOT NULL,
    `before` JSON NULL,
    `after` JSON NULL,
    `ipAddress` VARCHAR(64) NULL,
    `at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `audit_log_entityType_entityId_idx`(`entityType`, `entityId`),
    INDEX `audit_log_actorId_at_idx`(`actorId`, `at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `locale` (
    `code` VARCHAR(8) NOT NULL,
    `name` VARCHAR(64) NOT NULL,
    `nativeName` VARCHAR(64) NOT NULL,
    `dir` VARCHAR(3) NOT NULL DEFAULT 'ltr',
    `enabled` BOOLEAN NOT NULL DEFAULT true,
    `sortOrder` INTEGER NOT NULL,

    PRIMARY KEY (`code`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `currency` (
    `code` CHAR(3) NOT NULL,
    `symbol` VARCHAR(8) NOT NULL,
    `decimals` INTEGER NOT NULL DEFAULT 2,
    `enabled` BOOLEAN NOT NULL DEFAULT true,

    PRIMARY KEY (`code`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `destination` (
    `id` VARCHAR(32) NOT NULL,
    `key` VARCHAR(64) NOT NULL,
    `heroAssetId` VARCHAR(32) NULL,
    `latitude` DECIMAL(9, 6) NULL,
    `longitude` DECIMAL(9, 6) NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `status` ENUM('DRAFT', 'SCHEDULED', 'PUBLISHED', 'UNPUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `deletedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `destination_key_key`(`key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `destination_translation` (
    `id` VARCHAR(32) NOT NULL,
    `destinationId` VARCHAR(32) NOT NULL,
    `locale` VARCHAR(8) NOT NULL,
    `name` VARCHAR(160) NOT NULL,
    `slug` VARCHAR(160) NOT NULL,
    `intro` TEXT NULL,
    `body` JSON NULL,
    `bestTimeToVisit` TEXT NULL,
    `seoTitle` VARCHAR(160) NULL,
    `seoDescription` VARCHAR(320) NULL,
    `status` ENUM('DRAFT', 'IN_PROGRESS', 'NEEDS_REVIEW', 'PUBLISHED') NOT NULL DEFAULT 'DRAFT',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `destination_translation_destinationId_locale_key`(`destinationId`, `locale`),
    UNIQUE INDEX `destination_translation_locale_slug_key`(`locale`, `slug`),
    FULLTEXT INDEX `destination_translation_name_intro_idx`(`name`, `intro`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `destination_highlight` (
    `id` VARCHAR(32) NOT NULL,
    `destinationId` VARCHAR(32) NOT NULL,
    `assetId` VARCHAR(32) NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `translations` JSON NOT NULL,

    INDEX `destination_highlight_destinationId_idx`(`destinationId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `category` (
    `id` VARCHAR(32) NOT NULL,
    `key` VARCHAR(64) NOT NULL,
    `appliesTo` JSON NOT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `category_key_key`(`key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `category_translation` (
    `id` VARCHAR(32) NOT NULL,
    `categoryId` VARCHAR(32) NOT NULL,
    `locale` VARCHAR(8) NOT NULL,
    `name` VARCHAR(160) NOT NULL,
    `slug` VARCHAR(160) NOT NULL,
    `status` ENUM('DRAFT', 'IN_PROGRESS', 'NEEDS_REVIEW', 'PUBLISHED') NOT NULL DEFAULT 'DRAFT',

    UNIQUE INDEX `category_translation_categoryId_locale_key`(`categoryId`, `locale`),
    UNIQUE INDEX `category_translation_locale_slug_key`(`locale`, `slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `product` (
    `id` VARCHAR(32) NOT NULL,
    `code` VARCHAR(32) NOT NULL,
    `type` ENUM('TOUR', 'EXCURSION') NOT NULL,
    `bookingMode` ENUM('INSTANT', 'ON_REQUEST') NOT NULL DEFAULT 'ON_REQUEST',
    `primaryDestinationId` VARCHAR(32) NOT NULL,
    `durationMinutes` INTEGER NULL,
    `durationDays` INTEGER NULL,
    `durationLabelOverride` BOOLEAN NOT NULL DEFAULT false,
    `baseCurrency` CHAR(3) NOT NULL DEFAULT 'USD',
    `pricingModel` ENUM('PER_PERSON', 'PER_GROUP', 'PRIVATE_FLAT') NOT NULL DEFAULT 'PER_PERSON',
    `minParticipants` INTEGER NOT NULL DEFAULT 1,
    `maxParticipants` INTEGER NULL,
    `minAge` INTEGER NULL,
    `childAgeMin` INTEGER NOT NULL DEFAULT 2,
    `childAgeMax` INTEGER NOT NULL DEFAULT 11,
    `cutoffHours` INTEGER NOT NULL DEFAULT 24,
    `depositType` ENUM('PERCENTAGE', 'FIXED') NULL,
    `depositValue` DECIMAL(14, 2) NULL,
    `coverAssetId` VARCHAR(32) NULL,
    `videoAssetIds` JSON NULL,
    `isFeatured` BOOLEAN NOT NULL DEFAULT false,
    `featuredOrder` INTEGER NULL,
    `status` ENUM('DRAFT', 'SCHEDULED', 'PUBLISHED', 'UNPUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `publishedAt` DATETIME(3) NULL,
    `deletedAt` DATETIME(3) NULL,
    `needsReview` BOOLEAN NOT NULL DEFAULT false,
    `provenance` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `product_code_key`(`code`),
    INDEX `product_type_status_idx`(`type`, `status`),
    INDEX `product_primaryDestinationId_status_idx`(`primaryDestinationId`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `product_destination` (
    `productId` VARCHAR(32) NOT NULL,
    `destinationId` VARCHAR(32) NOT NULL,

    INDEX `product_destination_destinationId_idx`(`destinationId`),
    PRIMARY KEY (`productId`, `destinationId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `product_category` (
    `productId` VARCHAR(32) NOT NULL,
    `categoryId` VARCHAR(32) NOT NULL,

    INDEX `product_category_categoryId_idx`(`categoryId`),
    PRIMARY KEY (`productId`, `categoryId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `product_translation` (
    `id` VARCHAR(32) NOT NULL,
    `productId` VARCHAR(32) NOT NULL,
    `locale` VARCHAR(8) NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `slug` VARCHAR(200) NOT NULL,
    `summary` TEXT NULL,
    `description` JSON NULL,
    `included` JSON NULL,
    `excluded` JSON NULL,
    `importantInfo` JSON NULL,
    `participantRequirements` JSON NULL,
    `meetingInfo` TEXT NULL,
    `cancellationPolicy` JSON NULL,
    `seoTitle` VARCHAR(160) NULL,
    `seoDescription` VARCHAR(320) NULL,
    `ogAssetId` VARCHAR(32) NULL,
    `status` ENUM('DRAFT', 'IN_PROGRESS', 'NEEDS_REVIEW', 'PUBLISHED') NOT NULL DEFAULT 'DRAFT',
    `reviewedById` VARCHAR(32) NULL,
    `reviewedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `product_translation_productId_locale_key`(`productId`, `locale`),
    UNIQUE INDEX `product_translation_locale_slug_key`(`locale`, `slug`),
    FULLTEXT INDEX `product_translation_title_summary_idx`(`title`, `summary`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `itinerary_stop` (
    `id` VARCHAR(32) NOT NULL,
    `productId` VARCHAR(32) NOT NULL,
    `dayNumber` INTEGER NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `startTime` VARCHAR(5) NULL,
    `assetId` VARCHAR(32) NULL,
    `translations` JSON NOT NULL,

    INDEX `itinerary_stop_productId_sortOrder_idx`(`productId`, `sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `product_media` (
    `productId` VARCHAR(32) NOT NULL,
    `assetId` VARCHAR(32) NOT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,

    INDEX `product_media_assetId_idx`(`assetId`),
    PRIMARY KEY (`productId`, `assetId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `price_tier` (
    `id` VARCHAR(32) NOT NULL,
    `productId` VARCHAR(32) NOT NULL,
    `label` VARCHAR(120) NULL,
    `validFrom` DATE NULL,
    `validTo` DATE NULL,
    `paxType` ENUM('ADULT', 'CHILD', 'INFANT') NULL,
    `minGroupSize` INTEGER NULL,
    `maxGroupSize` INTEGER NULL,
    `amount` DECIMAL(14, 2) NOT NULL,
    `currency` CHAR(3) NOT NULL DEFAULT 'USD',
    `priority` INTEGER NOT NULL DEFAULT 0,

    INDEX `price_tier_productId_validFrom_validTo_idx`(`productId`, `validFrom`, `validTo`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `product_option` (
    `id` VARCHAR(32) NOT NULL,
    `productId` VARCHAR(32) NOT NULL,
    `pricingModel` ENUM('PER_PERSON', 'PER_GROUP', 'PRIVATE_FLAT') NOT NULL,
    `amount` DECIMAL(14, 2) NOT NULL,
    `currency` CHAR(3) NOT NULL DEFAULT 'USD',
    `required` BOOLEAN NOT NULL DEFAULT false,
    `maxQuantity` INTEGER NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `translations` JSON NOT NULL,

    INDEX `product_option_productId_idx`(`productId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `pickup_point` (
    `id` VARCHAR(32) NOT NULL,
    `productId` VARCHAR(32) NULL,
    `destinationId` VARCHAR(32) NOT NULL,
    `name` VARCHAR(200) NOT NULL,
    `type` VARCHAR(20) NOT NULL,
    `pickupTimeOffsetMin` INTEGER NULL,
    `extraFee` DECIMAL(14, 2) NULL,

    INDEX `pickup_point_destinationId_idx`(`destinationId`),
    INDEX `pickup_point_productId_idx`(`productId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tax_fee` (
    `id` VARCHAR(32) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `kind` ENUM('PERCENTAGE', 'FIXED') NOT NULL,
    `value` DECIMAL(14, 4) NOT NULL,
    `appliesToAll` BOOLEAN NOT NULL DEFAULT true,
    `productIds` JSON NULL,
    `inclusive` BOOLEAN NOT NULL DEFAULT true,
    `active` BOOLEAN NOT NULL DEFAULT true,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `availability_rule` (
    `id` VARCHAR(32) NOT NULL,
    `productId` VARCHAR(32) NOT NULL,
    `kind` ENUM('WEEKLY', 'DATE_RANGE', 'SPECIFIC_DATES') NOT NULL,
    `daysOfWeek` JSON NULL,
    `dateFrom` DATE NULL,
    `dateTo` DATE NULL,
    `specificDates` JSON NULL,
    `startTimes` JSON NOT NULL,
    `capacity` INTEGER NOT NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,

    INDEX `availability_rule_productId_idx`(`productId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `departure` (
    `id` VARCHAR(32) NOT NULL,
    `productId` VARCHAR(32) NOT NULL,
    `ruleId` VARCHAR(32) NULL,
    `startsAt` DATETIME(3) NOT NULL,
    `capacity` INTEGER NOT NULL,
    `seatsReserved` INTEGER NOT NULL DEFAULT 0,
    `seatsHeld` INTEGER NOT NULL DEFAULT 0,
    `status` ENUM('OPEN', 'CLOSED', 'BLOCKED', 'CANCELLED') NOT NULL DEFAULT 'OPEN',
    `isOverride` BOOLEAN NOT NULL DEFAULT false,
    `note` TEXT NULL,

    INDEX `departure_startsAt_status_idx`(`startsAt`, `status`),
    UNIQUE INDEX `departure_productId_startsAt_key`(`productId`, `startsAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `blackout_date` (
    `id` VARCHAR(32) NOT NULL,
    `productId` VARCHAR(32) NULL,
    `date` DATE NOT NULL,
    `reason` VARCHAR(200) NULL,

    INDEX `blackout_date_date_idx`(`date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `booking` (
    `id` VARCHAR(32) NOT NULL,
    `reference` VARCHAR(20) NOT NULL,
    `customerId` VARCHAR(32) NULL,
    `contactName` VARCHAR(120) NOT NULL,
    `contactEmail` VARCHAR(254) NOT NULL,
    `contactPhone` VARCHAR(40) NULL,
    `contactCountry` CHAR(2) NULL,
    `productId` VARCHAR(32) NOT NULL,
    `departureId` VARCHAR(32) NULL,
    `travelDate` DATE NOT NULL,
    `status` ENUM('PENDING', 'AWAITING_PAYMENT', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'REFUNDED') NOT NULL DEFAULT 'PENDING',
    `paymentStatus` ENUM('UNPAID', 'DEPOSIT_PAID', 'PARTIALLY_PAID', 'FULLY_PAID', 'REFUND_PENDING', 'PARTIALLY_REFUNDED', 'REFUNDED', 'FAILED') NOT NULL DEFAULT 'UNPAID',
    `productSnapshot` JSON NOT NULL,
    `currency` CHAR(3) NOT NULL DEFAULT 'USD',
    `subtotal` DECIMAL(14, 2) NOT NULL,
    `discountTotal` DECIMAL(14, 2) NOT NULL DEFAULT 0,
    `taxTotal` DECIMAL(14, 2) NOT NULL DEFAULT 0,
    `total` DECIMAL(14, 2) NOT NULL,
    `depositDue` DECIMAL(14, 2) NULL,
    `amountPaid` DECIMAL(14, 2) NOT NULL DEFAULT 0,
    `amountRefunded` DECIMAL(14, 2) NOT NULL DEFAULT 0,
    `couponId` VARCHAR(32) NULL,
    `pickupPointId` VARCHAR(32) NULL,
    `pickupDetails` TEXT NULL,
    `customerNotes` TEXT NULL,
    `locale` VARCHAR(8) NOT NULL,
    `source` VARCHAR(20) NOT NULL DEFAULT 'web',
    `assignedStaffId` VARCHAR(32) NULL,
    `enquiryId` VARCHAR(32) NULL,
    `confirmedAt` DATETIME(3) NULL,
    `cancelledAt` DATETIME(3) NULL,
    `cancellationReason` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `booking_reference_key`(`reference`),
    INDEX `booking_status_travelDate_idx`(`status`, `travelDate`),
    INDEX `booking_customerId_idx`(`customerId`),
    INDEX `booking_contactEmail_idx`(`contactEmail`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `booking_line` (
    `id` VARCHAR(32) NOT NULL,
    `bookingId` VARCHAR(32) NOT NULL,
    `kind` VARCHAR(16) NOT NULL,
    `label` VARCHAR(200) NOT NULL,
    `paxType` ENUM('ADULT', 'CHILD', 'INFANT') NULL,
    `quantity` INTEGER NOT NULL,
    `unitAmount` DECIMAL(14, 2) NOT NULL,
    `lineTotal` DECIMAL(14, 2) NOT NULL,
    `refId` VARCHAR(32) NULL,

    INDEX `booking_line_bookingId_idx`(`bookingId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `booking_traveller` (
    `id` VARCHAR(32) NOT NULL,
    `bookingId` VARCHAR(32) NOT NULL,
    `paxType` ENUM('ADULT', 'CHILD', 'INFANT') NOT NULL,
    `fullName` VARCHAR(160) NOT NULL,
    `nationality` CHAR(2) NULL,
    `dateOfBirth` DATE NULL,
    `passportNumber` TEXT NULL,

    INDEX `booking_traveller_bookingId_idx`(`bookingId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `booking_hold` (
    `id` VARCHAR(32) NOT NULL,
    `bookingId` VARCHAR(32) NOT NULL,
    `departureId` VARCHAR(32) NOT NULL,
    `seats` INTEGER NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `releasedAt` DATETIME(3) NULL,

    INDEX `booking_hold_expiresAt_idx`(`expiresAt`),
    INDEX `booking_hold_bookingId_idx`(`bookingId`),
    INDEX `booking_hold_departureId_idx`(`departureId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `booking_event` (
    `id` VARCHAR(32) NOT NULL,
    `bookingId` VARCHAR(32) NOT NULL,
    `actorId` VARCHAR(32) NULL,
    `type` VARCHAR(40) NOT NULL,
    `data` JSON NULL,
    `at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `booking_event_bookingId_at_idx`(`bookingId`, `at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `booking_note` (
    `id` VARCHAR(32) NOT NULL,
    `bookingId` VARCHAR(32) NOT NULL,
    `authorId` VARCHAR(32) NOT NULL,
    `body` TEXT NOT NULL,
    `internal` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `booking_note_bookingId_idx`(`bookingId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payment_method` (
    `code` ENUM('PAYPAL', 'BANK_TRANSFER', 'INSTAPAY', 'VODAFONE_CASH', 'CASH_ON_SITE') NOT NULL,
    `enabled` BOOLEAN NOT NULL DEFAULT false,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `acceptedCurrencies` JSON NOT NULL,
    `allowsDeposit` BOOLEAN NOT NULL DEFAULT true,
    `config` JSON NOT NULL,
    `translations` JSON NOT NULL,

    PRIMARY KEY (`code`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payment` (
    `id` VARCHAR(32) NOT NULL,
    `bookingId` VARCHAR(32) NOT NULL,
    `method` ENUM('PAYPAL', 'BANK_TRANSFER', 'INSTAPAY', 'VODAFONE_CASH', 'CASH_ON_SITE') NOT NULL,
    `status` ENUM('CREATED', 'PENDING_VERIFICATION', 'COMPLETED', 'REJECTED', 'FAILED', 'VOIDED') NOT NULL,
    `amount` DECIMAL(14, 2) NOT NULL,
    `currency` CHAR(3) NOT NULL DEFAULT 'USD',
    `amountInBookingCurrency` DECIMAL(14, 2) NOT NULL,
    `fxRate` DECIMAL(18, 8) NULL,
    `providerOrderId` VARCHAR(64) NULL,
    `providerCaptureId` VARCHAR(64) NULL,
    `customerReference` VARCHAR(120) NULL,
    `proofAssetId` VARCHAR(32) NULL,
    `verifiedById` VARCHAR(32) NULL,
    `verifiedAt` DATETIME(3) NULL,
    `rejectionReason` TEXT NULL,
    `paidAt` DATETIME(3) NULL,
    `raw` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `payment_providerCaptureId_key`(`providerCaptureId`),
    INDEX `payment_status_method_idx`(`status`, `method`),
    INDEX `payment_bookingId_idx`(`bookingId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `refund` (
    `id` VARCHAR(32) NOT NULL,
    `paymentId` VARCHAR(32) NOT NULL,
    `bookingId` VARCHAR(32) NOT NULL,
    `amount` DECIMAL(14, 2) NOT NULL,
    `currency` CHAR(3) NOT NULL DEFAULT 'USD',
    `reason` TEXT NOT NULL,
    `status` ENUM('REQUESTED', 'APPROVED', 'PROCESSING', 'COMPLETED', 'REJECTED') NOT NULL,
    `providerRefundId` VARCHAR(64) NULL,
    `processedById` VARCHAR(32) NULL,
    `processedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `refund_providerRefundId_key`(`providerRefundId`),
    INDEX `refund_paymentId_idx`(`paymentId`),
    INDEX `refund_bookingId_idx`(`bookingId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `webhook_event` (
    `id` VARCHAR(100) NOT NULL,
    `provider` VARCHAR(32) NOT NULL,
    `type` VARCHAR(100) NOT NULL,
    `payload` JSON NOT NULL,
    `processedAt` DATETIME(3) NULL,
    `error` TEXT NULL,
    `receivedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `coupon` (
    `id` VARCHAR(32) NOT NULL,
    `code` VARCHAR(40) NOT NULL,
    `type` ENUM('PERCENTAGE', 'FIXED') NOT NULL,
    `value` DECIMAL(14, 2) NOT NULL,
    `currency` CHAR(3) NULL,
    `startsAt` DATETIME(3) NULL,
    `endsAt` DATETIME(3) NULL,
    `maxUses` INTEGER NULL,
    `maxUsesPerCustomer` INTEGER NULL,
    `usedCount` INTEGER NOT NULL DEFAULT 0,
    `minBookingAmount` DECIMAL(14, 2) NULL,
    `productIds` JSON NULL,
    `customerEmails` JSON NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `coupon_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `coupon_redemption` (
    `id` VARCHAR(32) NOT NULL,
    `couponId` VARCHAR(32) NOT NULL,
    `bookingId` VARCHAR(32) NOT NULL,
    `customerId` VARCHAR(32) NULL,
    `at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `coupon_redemption_bookingId_key`(`bookingId`),
    INDEX `coupon_redemption_couponId_idx`(`couponId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `favorite` (
    `userId` VARCHAR(32) NOT NULL,
    `productId` VARCHAR(32) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `favorite_productId_idx`(`productId`),
    PRIMARY KEY (`userId`, `productId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `review` (
    `id` VARCHAR(32) NOT NULL,
    `bookingId` VARCHAR(32) NOT NULL,
    `productId` VARCHAR(32) NOT NULL,
    `customerId` VARCHAR(32) NULL,
    `displayName` VARCHAR(120) NOT NULL,
    `country` CHAR(2) NULL,
    `rating` INTEGER NOT NULL,
    `title` VARCHAR(200) NULL,
    `body` TEXT NOT NULL,
    `locale` VARCHAR(8) NOT NULL,
    `photoAssetId` VARCHAR(32) NULL,
    `status` ENUM('PENDING', 'APPROVED', 'REJECTED', 'HIDDEN') NOT NULL DEFAULT 'PENDING',
    `moderatedById` VARCHAR(32) NULL,
    `moderatedAt` DATETIME(3) NULL,
    `rejectionReason` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `review_bookingId_key`(`bookingId`),
    INDEX `review_productId_status_idx`(`productId`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `testimonial` (
    `id` VARCHAR(32) NOT NULL,
    `reviewId` VARCHAR(32) NULL,
    `quote` TEXT NOT NULL,
    `author` VARCHAR(120) NOT NULL,
    `country` CHAR(2) NULL,
    `assetId` VARCHAR(32) NULL,
    `locale` VARCHAR(8) NOT NULL,
    `status` ENUM('DRAFT', 'SCHEDULED', 'PUBLISHED', 'UNPUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `sortOrder` INTEGER NOT NULL DEFAULT 0,

    INDEX `testimonial_status_locale_idx`(`status`, `locale`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `enquiry` (
    `id` VARCHAR(32) NOT NULL,
    `type` ENUM('CONTACT', 'TAILOR_MADE', 'BOOKING', 'GENERAL') NOT NULL,
    `status` ENUM('NEW', 'OPEN', 'IN_PROGRESS', 'REPLIED', 'CONVERTED', 'CLOSED') NOT NULL DEFAULT 'NEW',
    `name` VARCHAR(120) NOT NULL,
    `email` VARCHAR(254) NOT NULL,
    `phone` VARCHAR(40) NULL,
    `country` CHAR(2) NULL,
    `preferredContact` VARCHAR(20) NULL,
    `subject` VARCHAR(200) NULL,
    `message` TEXT NULL,
    `sourcePage` VARCHAR(500) NULL,
    `locale` VARCHAR(8) NOT NULL,
    `productId` VARCHAR(32) NULL,
    `data` JSON NULL,
    `assignedToId` VARCHAR(32) NULL,
    `nextFollowUpAt` DATETIME(3) NULL,
    `convertedBookingId` VARCHAR(32) NULL,
    `consentAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `enquiry_status_type_createdAt_idx`(`status`, `type`, `createdAt`),
    INDEX `enquiry_email_idx`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `enquiry_note` (
    `id` VARCHAR(32) NOT NULL,
    `enquiryId` VARCHAR(32) NOT NULL,
    `authorId` VARCHAR(32) NOT NULL,
    `body` TEXT NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `enquiry_note_enquiryId_idx`(`enquiryId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `enquiry_message` (
    `id` VARCHAR(32) NOT NULL,
    `enquiryId` VARCHAR(32) NOT NULL,
    `direction` VARCHAR(10) NOT NULL,
    `subject` VARCHAR(200) NOT NULL,
    `body` TEXT NOT NULL,
    `sentById` VARCHAR(32) NULL,
    `emailMessageId` VARCHAR(255) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `enquiry_message_enquiryId_idx`(`enquiryId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `support_ticket` (
    `id` VARCHAR(32) NOT NULL,
    `customerId` VARCHAR(32) NOT NULL,
    `bookingId` VARCHAR(32) NULL,
    `subject` VARCHAR(200) NOT NULL,
    `status` ENUM('NEW', 'OPEN', 'IN_PROGRESS', 'REPLIED', 'CONVERTED', 'CLOSED') NOT NULL DEFAULT 'NEW',
    `messages` JSON NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `support_ticket_customerId_idx`(`customerId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `notification` (
    `id` VARCHAR(32) NOT NULL,
    `userId` VARCHAR(32) NOT NULL,
    `channel` ENUM('IN_APP', 'EMAIL') NOT NULL,
    `type` VARCHAR(64) NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `body` TEXT NOT NULL,
    `link` VARCHAR(500) NULL,
    `readAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `notification_userId_readAt_idx`(`userId`, `readAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `newsletter_subscriber` (
    `id` VARCHAR(32) NOT NULL,
    `email` VARCHAR(254) NOT NULL,
    `locale` VARCHAR(8) NOT NULL,
    `status` VARCHAR(16) NOT NULL,
    `consentText` TEXT NOT NULL,
    `consentAt` DATETIME(3) NOT NULL,
    `confirmedAt` DATETIME(3) NULL,
    `unsubscribedAt` DATETIME(3) NULL,
    `unsubscribeTokenHash` CHAR(64) NOT NULL,

    UNIQUE INDEX `newsletter_subscriber_email_key`(`email`),
    UNIQUE INDEX `newsletter_subscriber_unsubscribeTokenHash_key`(`unsubscribeTokenHash`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `page` (
    `id` VARCHAR(32) NOT NULL,
    `key` VARCHAR(64) NOT NULL,
    `template` ENUM('STANDARD', 'THEME', 'LEGAL', 'ABOUT', 'CONTACT', 'LANDING') NOT NULL,
    `status` ENUM('DRAFT', 'SCHEDULED', 'PUBLISHED', 'UNPUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `publishAt` DATETIME(3) NULL,
    `heroAssetId` VARCHAR(32) NULL,
    `linkedArticleCategoryId` VARCHAR(32) NULL,
    `deletedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `page_key_key`(`key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `page_translation` (
    `id` VARCHAR(32) NOT NULL,
    `pageId` VARCHAR(32) NOT NULL,
    `locale` VARCHAR(8) NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `slug` VARCHAR(200) NOT NULL,
    `body` JSON NOT NULL,
    `seoTitle` VARCHAR(160) NULL,
    `seoDescription` VARCHAR(320) NULL,
    `status` ENUM('DRAFT', 'IN_PROGRESS', 'NEEDS_REVIEW', 'PUBLISHED') NOT NULL DEFAULT 'DRAFT',
    `legalReviewedAt` DATETIME(3) NULL,

    UNIQUE INDEX `page_translation_pageId_locale_key`(`pageId`, `locale`),
    UNIQUE INDEX `page_translation_locale_slug_key`(`locale`, `slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `homepage_section` (
    `id` VARCHAR(32) NOT NULL,
    `type` VARCHAR(40) NOT NULL,
    `sortOrder` INTEGER NOT NULL,
    `enabled` BOOLEAN NOT NULL DEFAULT true,
    `settings` JSON NOT NULL,
    `translations` JSON NOT NULL,

    INDEX `homepage_section_sortOrder_idx`(`sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `navigation_menu` (
    `id` VARCHAR(32) NOT NULL,
    `key` VARCHAR(64) NOT NULL,

    UNIQUE INDEX `navigation_menu_key_key`(`key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `navigation_item` (
    `id` VARCHAR(32) NOT NULL,
    `menuId` VARCHAR(32) NOT NULL,
    `parentId` VARCHAR(32) NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `linkType` VARCHAR(20) NOT NULL,
    `target` VARCHAR(500) NOT NULL,
    `translations` JSON NOT NULL,
    `visible` BOOLEAN NOT NULL DEFAULT true,

    INDEX `navigation_item_menuId_sortOrder_idx`(`menuId`, `sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `social_link` (
    `id` VARCHAR(32) NOT NULL,
    `platform` VARCHAR(32) NOT NULL,
    `url` VARCHAR(500) NOT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `enabled` BOOLEAN NOT NULL DEFAULT false,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `company_setting` (
    `key` VARCHAR(64) NOT NULL,
    `value` JSON NOT NULL,
    `updatedById` VARCHAR(32) NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `faq` (
    `id` VARCHAR(32) NOT NULL,
    `group` VARCHAR(64) NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `status` ENUM('DRAFT', 'SCHEDULED', 'PUBLISHED', 'UNPUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `translations` JSON NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `faq_assignment` (
    `faqId` VARCHAR(32) NOT NULL,
    `entityType` VARCHAR(20) NOT NULL,
    `entityId` VARCHAR(32) NOT NULL,

    INDEX `faq_assignment_entityType_entityId_idx`(`entityType`, `entityId`),
    PRIMARY KEY (`faqId`, `entityType`, `entityId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `article_category` (
    `id` VARCHAR(32) NOT NULL,
    `key` VARCHAR(64) NOT NULL,
    `heroAssetId` VARCHAR(32) NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `translations` JSON NOT NULL,

    UNIQUE INDEX `article_category_key_key`(`key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tag` (
    `id` VARCHAR(32) NOT NULL,
    `key` VARCHAR(64) NOT NULL,
    `translations` JSON NOT NULL,

    UNIQUE INDEX `tag_key_key`(`key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `author` (
    `id` VARCHAR(32) NOT NULL,
    `userId` VARCHAR(32) NULL,
    `name` VARCHAR(120) NOT NULL,
    `bio` JSON NULL,
    `avatarAssetId` VARCHAR(32) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `article` (
    `id` VARCHAR(32) NOT NULL,
    `categoryId` VARCHAR(32) NOT NULL,
    `authorId` VARCHAR(32) NULL,
    `coverAssetId` VARCHAR(32) NULL,
    `status` ENUM('DRAFT', 'SCHEDULED', 'PUBLISHED', 'UNPUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `publishAt` DATETIME(3) NULL,
    `publishedAt` DATETIME(3) NULL,
    `isFeatured` BOOLEAN NOT NULL DEFAULT false,
    `readingMinutes` INTEGER NULL,
    `deletedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `article_status_publishedAt_idx`(`status`, `publishedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `article_translation` (
    `id` VARCHAR(32) NOT NULL,
    `articleId` VARCHAR(32) NOT NULL,
    `locale` VARCHAR(8) NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `slug` VARCHAR(200) NOT NULL,
    `excerpt` TEXT NULL,
    `body` JSON NOT NULL,
    `seoTitle` VARCHAR(160) NULL,
    `seoDescription` VARCHAR(320) NULL,
    `status` ENUM('DRAFT', 'IN_PROGRESS', 'NEEDS_REVIEW', 'PUBLISHED') NOT NULL DEFAULT 'DRAFT',

    UNIQUE INDEX `article_translation_articleId_locale_key`(`articleId`, `locale`),
    UNIQUE INDEX `article_translation_locale_slug_key`(`locale`, `slug`),
    FULLTEXT INDEX `article_translation_title_excerpt_idx`(`title`, `excerpt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `article_tag` (
    `articleId` VARCHAR(32) NOT NULL,
    `tagId` VARCHAR(32) NOT NULL,

    INDEX `article_tag_tagId_idx`(`tagId`),
    PRIMARY KEY (`articleId`, `tagId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `article_relation` (
    `fromId` VARCHAR(32) NOT NULL,
    `toType` VARCHAR(20) NOT NULL,
    `toId` VARCHAR(32) NOT NULL,

    PRIMARY KEY (`fromId`, `toType`, `toId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `reel` (
    `id` VARCHAR(32) NOT NULL,
    `videoAssetId` VARCHAR(32) NULL,
    `embedUrl` VARCHAR(500) NULL,
    `posterAssetId` VARCHAR(32) NULL,
    `platform` VARCHAR(32) NULL,
    `socialUrl` VARCHAR(500) NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `status` ENUM('DRAFT', 'SCHEDULED', 'PUBLISHED', 'UNPUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `translations` JSON NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `banner` (
    `id` VARCHAR(32) NOT NULL,
    `placement` VARCHAR(40) NOT NULL,
    `assetId` VARCHAR(32) NULL,
    `startsAt` DATETIME(3) NULL,
    `endsAt` DATETIME(3) NULL,
    `status` ENUM('DRAFT', 'SCHEDULED', 'PUBLISHED', 'UNPUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `translations` JSON NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `media_folder` (
    `id` VARCHAR(32) NOT NULL,
    `parentId` VARCHAR(32) NULL,
    `name` VARCHAR(120) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `media_asset` (
    `id` VARCHAR(32) NOT NULL,
    `kind` ENUM('IMAGE', 'VIDEO', 'DOCUMENT') NOT NULL,
    `folderId` VARCHAR(32) NULL,
    `storageKey` VARCHAR(255) NOT NULL,
    `bucket` VARCHAR(16) NOT NULL,
    `mimeType` VARCHAR(100) NOT NULL,
    `bytes` INTEGER NOT NULL,
    `width` INTEGER NULL,
    `height` INTEGER NULL,
    `durationSec` DECIMAL(8, 2) NULL,
    `originalFilename` VARCHAR(255) NOT NULL,
    `seoFilename` VARCHAR(255) NULL,
    `checksum` CHAR(64) NOT NULL,
    `focalX` DECIMAL(5, 4) NULL,
    `focalY` DECIMAL(5, 4) NULL,
    `crops` JSON NULL,
    `tags` JSON NULL,
    `uploadedById` VARCHAR(32) NOT NULL,
    `processingState` VARCHAR(16) NOT NULL DEFAULT 'pending',
    `videoSettings` JSON NULL,
    `deletedAt` DATETIME(3) NULL,
    `translations` JSON NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `media_asset_storageKey_key`(`storageKey`),
    INDEX `media_asset_kind_deletedAt_idx`(`kind`, `deletedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `media_variant` (
    `id` VARCHAR(32) NOT NULL,
    `assetId` VARCHAR(32) NOT NULL,
    `preset` VARCHAR(40) NOT NULL,
    `format` VARCHAR(10) NOT NULL,
    `width` INTEGER NOT NULL,
    `height` INTEGER NOT NULL,
    `storageKey` VARCHAR(255) NOT NULL,
    `bytes` INTEGER NOT NULL,

    UNIQUE INDEX `media_variant_storageKey_key`(`storageKey`),
    INDEX `media_variant_assetId_idx`(`assetId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `media_usage` (
    `assetId` VARCHAR(32) NOT NULL,
    `entityType` VARCHAR(40) NOT NULL,
    `entityId` VARCHAR(32) NOT NULL,
    `field` VARCHAR(64) NOT NULL,

    INDEX `media_usage_entityType_entityId_idx`(`entityType`, `entityId`),
    PRIMARY KEY (`assetId`, `entityType`, `entityId`, `field`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `seo_override` (
    `id` VARCHAR(32) NOT NULL,
    `entityType` VARCHAR(40) NOT NULL,
    `entityId` VARCHAR(32) NOT NULL,
    `locale` VARCHAR(8) NOT NULL,
    `title` VARCHAR(160) NULL,
    `description` VARCHAR(320) NULL,
    `canonicalUrl` VARCHAR(500) NULL,
    `noindex` BOOLEAN NOT NULL DEFAULT false,
    `structuredData` JSON NULL,

    UNIQUE INDEX `seo_override_entityType_entityId_locale_key`(`entityType`, `entityId`, `locale`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `redirect` (
    `id` VARCHAR(32) NOT NULL,
    `fromPath` VARCHAR(500) NOT NULL,
    `toPath` VARCHAR(500) NOT NULL,
    `statusCode` INTEGER NOT NULL DEFAULT 301,
    `hits` INTEGER NOT NULL DEFAULT 0,
    `active` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `redirect_fromPath_key`(`fromPath`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `link_check` (
    `id` VARCHAR(32) NOT NULL,
    `sourceType` VARCHAR(40) NOT NULL,
    `sourceId` VARCHAR(32) NOT NULL,
    `url` VARCHAR(1000) NOT NULL,
    `statusCode` INTEGER NULL,
    `checkedAt` DATETIME(3) NOT NULL,
    `ok` BOOLEAN NOT NULL,

    INDEX `link_check_ok_checkedAt_idx`(`ok`, `checkedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `email_template` (
    `id` VARCHAR(32) NOT NULL,
    `key` VARCHAR(64) NOT NULL,
    `locale` VARCHAR(8) NOT NULL,
    `subject` VARCHAR(200) NOT NULL,
    `body` TEXT NOT NULL,
    `status` ENUM('DRAFT', 'IN_PROGRESS', 'NEEDS_REVIEW', 'PUBLISHED') NOT NULL DEFAULT 'DRAFT',

    UNIQUE INDEX `email_template_key_locale_key`(`key`, `locale`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `email_log` (
    `id` VARCHAR(32) NOT NULL,
    `to` VARCHAR(254) NOT NULL,
    `templateKey` VARCHAR(64) NOT NULL,
    `locale` VARCHAR(8) NOT NULL,
    `subject` VARCHAR(200) NOT NULL,
    `html` MEDIUMTEXT NOT NULL,
    `text` TEXT NOT NULL,
    `bookingId` VARCHAR(32) NULL,
    `status` ENUM('QUEUED', 'SENT', 'FAILED') NOT NULL DEFAULT 'QUEUED',
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `providerMessageId` VARCHAR(255) NULL,
    `error` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `sentAt` DATETIME(3) NULL,

    INDEX `email_log_status_createdAt_idx`(`status`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `system_error` (
    `id` VARCHAR(32) NOT NULL,
    `source` VARCHAR(64) NOT NULL,
    `message` TEXT NOT NULL,
    `context` JSON NULL,
    `at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `system_error_at_idx`(`at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `rate_limit_bucket` (
    `key` VARCHAR(255) NOT NULL,
    `count` INTEGER NOT NULL,
    `resetAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `session` ADD CONSTRAINT `session_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `account` ADD CONSTRAINT `account_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `two_factor` ADD CONSTRAINT `two_factor_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `customer_profile` ADD CONSTRAINT `customer_profile_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `staff_profile` ADD CONSTRAINT `staff_profile_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `role_permission` ADD CONSTRAINT `role_permission_roleId_fkey` FOREIGN KEY (`roleId`) REFERENCES `role`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `staff_role` ADD CONSTRAINT `staff_role_staffId_fkey` FOREIGN KEY (`staffId`) REFERENCES `staff_profile`(`userId`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `staff_role` ADD CONSTRAINT `staff_role_roleId_fkey` FOREIGN KEY (`roleId`) REFERENCES `role`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `staff_invitation` ADD CONSTRAINT `staff_invitation_invitedById_fkey` FOREIGN KEY (`invitedById`) REFERENCES `staff_profile`(`userId`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `login_event` ADD CONSTRAINT `login_event_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `audit_log` ADD CONSTRAINT `audit_log_actorId_fkey` FOREIGN KEY (`actorId`) REFERENCES `user`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `destination` ADD CONSTRAINT `destination_heroAssetId_fkey` FOREIGN KEY (`heroAssetId`) REFERENCES `media_asset`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `destination_translation` ADD CONSTRAINT `destination_translation_destinationId_fkey` FOREIGN KEY (`destinationId`) REFERENCES `destination`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `destination_highlight` ADD CONSTRAINT `destination_highlight_destinationId_fkey` FOREIGN KEY (`destinationId`) REFERENCES `destination`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `category_translation` ADD CONSTRAINT `category_translation_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `category`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product` ADD CONSTRAINT `product_primaryDestinationId_fkey` FOREIGN KEY (`primaryDestinationId`) REFERENCES `destination`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product` ADD CONSTRAINT `product_coverAssetId_fkey` FOREIGN KEY (`coverAssetId`) REFERENCES `media_asset`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_destination` ADD CONSTRAINT `product_destination_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `product`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_destination` ADD CONSTRAINT `product_destination_destinationId_fkey` FOREIGN KEY (`destinationId`) REFERENCES `destination`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_category` ADD CONSTRAINT `product_category_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `product`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_category` ADD CONSTRAINT `product_category_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `category`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_translation` ADD CONSTRAINT `product_translation_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `product`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `itinerary_stop` ADD CONSTRAINT `itinerary_stop_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `product`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_media` ADD CONSTRAINT `product_media_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `product`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_media` ADD CONSTRAINT `product_media_assetId_fkey` FOREIGN KEY (`assetId`) REFERENCES `media_asset`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `price_tier` ADD CONSTRAINT `price_tier_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `product`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_option` ADD CONSTRAINT `product_option_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `product`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `pickup_point` ADD CONSTRAINT `pickup_point_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `product`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `pickup_point` ADD CONSTRAINT `pickup_point_destinationId_fkey` FOREIGN KEY (`destinationId`) REFERENCES `destination`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `availability_rule` ADD CONSTRAINT `availability_rule_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `product`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `departure` ADD CONSTRAINT `departure_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `product`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `departure` ADD CONSTRAINT `departure_ruleId_fkey` FOREIGN KEY (`ruleId`) REFERENCES `availability_rule`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `blackout_date` ADD CONSTRAINT `blackout_date_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `product`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `booking` ADD CONSTRAINT `booking_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `user`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `booking` ADD CONSTRAINT `booking_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `booking` ADD CONSTRAINT `booking_departureId_fkey` FOREIGN KEY (`departureId`) REFERENCES `departure`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `booking` ADD CONSTRAINT `booking_couponId_fkey` FOREIGN KEY (`couponId`) REFERENCES `coupon`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `booking` ADD CONSTRAINT `booking_pickupPointId_fkey` FOREIGN KEY (`pickupPointId`) REFERENCES `pickup_point`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `booking_line` ADD CONSTRAINT `booking_line_bookingId_fkey` FOREIGN KEY (`bookingId`) REFERENCES `booking`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `booking_traveller` ADD CONSTRAINT `booking_traveller_bookingId_fkey` FOREIGN KEY (`bookingId`) REFERENCES `booking`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `booking_hold` ADD CONSTRAINT `booking_hold_bookingId_fkey` FOREIGN KEY (`bookingId`) REFERENCES `booking`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `booking_hold` ADD CONSTRAINT `booking_hold_departureId_fkey` FOREIGN KEY (`departureId`) REFERENCES `departure`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `booking_event` ADD CONSTRAINT `booking_event_bookingId_fkey` FOREIGN KEY (`bookingId`) REFERENCES `booking`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `booking_note` ADD CONSTRAINT `booking_note_bookingId_fkey` FOREIGN KEY (`bookingId`) REFERENCES `booking`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payment` ADD CONSTRAINT `payment_bookingId_fkey` FOREIGN KEY (`bookingId`) REFERENCES `booking`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refund` ADD CONSTRAINT `refund_paymentId_fkey` FOREIGN KEY (`paymentId`) REFERENCES `payment`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `refund` ADD CONSTRAINT `refund_bookingId_fkey` FOREIGN KEY (`bookingId`) REFERENCES `booking`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `coupon_redemption` ADD CONSTRAINT `coupon_redemption_couponId_fkey` FOREIGN KEY (`couponId`) REFERENCES `coupon`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `coupon_redemption` ADD CONSTRAINT `coupon_redemption_bookingId_fkey` FOREIGN KEY (`bookingId`) REFERENCES `booking`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `favorite` ADD CONSTRAINT `favorite_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `favorite` ADD CONSTRAINT `favorite_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `product`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `review` ADD CONSTRAINT `review_bookingId_fkey` FOREIGN KEY (`bookingId`) REFERENCES `booking`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `review` ADD CONSTRAINT `review_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `testimonial` ADD CONSTRAINT `testimonial_reviewId_fkey` FOREIGN KEY (`reviewId`) REFERENCES `review`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `enquiry` ADD CONSTRAINT `enquiry_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `product`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `enquiry_note` ADD CONSTRAINT `enquiry_note_enquiryId_fkey` FOREIGN KEY (`enquiryId`) REFERENCES `enquiry`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `enquiry_message` ADD CONSTRAINT `enquiry_message_enquiryId_fkey` FOREIGN KEY (`enquiryId`) REFERENCES `enquiry`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `notification` ADD CONSTRAINT `notification_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `page_translation` ADD CONSTRAINT `page_translation_pageId_fkey` FOREIGN KEY (`pageId`) REFERENCES `page`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `navigation_item` ADD CONSTRAINT `navigation_item_menuId_fkey` FOREIGN KEY (`menuId`) REFERENCES `navigation_menu`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `navigation_item` ADD CONSTRAINT `navigation_item_parentId_fkey` FOREIGN KEY (`parentId`) REFERENCES `navigation_item`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `faq_assignment` ADD CONSTRAINT `faq_assignment_faqId_fkey` FOREIGN KEY (`faqId`) REFERENCES `faq`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `article` ADD CONSTRAINT `article_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `article_category`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `article` ADD CONSTRAINT `article_authorId_fkey` FOREIGN KEY (`authorId`) REFERENCES `author`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `article_translation` ADD CONSTRAINT `article_translation_articleId_fkey` FOREIGN KEY (`articleId`) REFERENCES `article`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `article_tag` ADD CONSTRAINT `article_tag_articleId_fkey` FOREIGN KEY (`articleId`) REFERENCES `article`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `article_tag` ADD CONSTRAINT `article_tag_tagId_fkey` FOREIGN KEY (`tagId`) REFERENCES `tag`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `article_relation` ADD CONSTRAINT `article_relation_fromId_fkey` FOREIGN KEY (`fromId`) REFERENCES `article`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `media_folder` ADD CONSTRAINT `media_folder_parentId_fkey` FOREIGN KEY (`parentId`) REFERENCES `media_folder`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `media_asset` ADD CONSTRAINT `media_asset_folderId_fkey` FOREIGN KEY (`folderId`) REFERENCES `media_folder`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `media_variant` ADD CONSTRAINT `media_variant_assetId_fkey` FOREIGN KEY (`assetId`) REFERENCES `media_asset`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `media_usage` ADD CONSTRAINT `media_usage_assetId_fkey` FOREIGN KEY (`assetId`) REFERENCES `media_asset`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- ───────── Hand-written constraints (not expressible in Prisma schema) ─────────
-- Overbooking guard (D-010): seat counters can never go negative or exceed capacity.
ALTER TABLE `departure` ADD CONSTRAINT `departure_seats_check`
  CHECK (`seatsReserved` >= 0 AND `seatsHeld` >= 0 AND `capacity` >= 0 AND `seatsReserved` + `seatsHeld` <= `capacity`);
ALTER TABLE `review` ADD CONSTRAINT `review_rating_check` CHECK (`rating` BETWEEN 1 AND 5);
ALTER TABLE `booking` ADD CONSTRAINT `booking_amounts_check`
  CHECK (`subtotal` >= 0 AND `total` >= 0 AND `amountPaid` >= 0 AND `amountRefunded` >= 0 AND `amountRefunded` <= `amountPaid`);
ALTER TABLE `payment` ADD CONSTRAINT `payment_amount_check` CHECK (`amount` > 0);
ALTER TABLE `refund` ADD CONSTRAINT `refund_amount_check` CHECK (`amount` > 0);
ALTER TABLE `price_tier` ADD CONSTRAINT `price_tier_amount_check` CHECK (`amount` >= 0);
