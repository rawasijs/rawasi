-- One table: otp_challenges
CREATE TABLE `otp_challenges` (
    `id` CHAR(36) NOT NULL,
    `destination` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `purpose` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `code_hash` VARCHAR(255) NOT NULL,
    `expires_at` DATETIME(3) NOT NULL,
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `consumed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL,

    INDEX `otp_challenges_destination_purpose_created_at_idx`(`destination`, `purpose`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
