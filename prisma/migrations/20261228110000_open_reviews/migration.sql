-- Reviews from the open form have no booking (D-081). Only loosens and adds, so the version that is live keeps working.
ALTER TABLE `review`
    MODIFY `bookingId` VARCHAR(32) NULL,
    ADD COLUMN `email` VARCHAR(254) NULL,
    ADD COLUMN `consentAt` DATETIME(3) NULL;
