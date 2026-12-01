-- AlterTable
ALTER TABLE `booking` ADD COLUMN `paymentDueAt` DATETIME(3) NULL,
    ADD COLUMN `preferredPaymentMethod` ENUM('PAYPAL', 'BANK_TRANSFER', 'INSTAPAY', 'VODAFONE_CASH', 'CASH_ON_SITE') NULL,
    ADD COLUMN `seatState` VARCHAR(10) NOT NULL DEFAULT 'NONE',
    ADD COLUMN `seats` INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX `booking_status_paymentDueAt_idx` ON `booking`(`status`, `paymentDueAt`);

-- Seat bookkeeping is checked by the database as well (D-040).
ALTER TABLE `booking` ADD CONSTRAINT `booking_seats_check`
  CHECK (`seats` >= 0 AND `seatState` IN ('NONE', 'HELD', 'RESERVED'));
