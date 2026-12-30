-- CreateTable
CREATE TABLE `integration_settings` (
    `service` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `provider` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `active_of` VARCHAR(255) COLLATE utf8mb4_bin NULL,
    `values` JSON NOT NULL,
    `secret` LONGTEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `integration_settings_active_of_key`(`active_of`),
    PRIMARY KEY (`service`, `provider`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `integration_tests` (
    `service` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `provider` LONGTEXT NOT NULL,
    `result` LONGTEXT NOT NULL,
    `code` LONGTEXT NOT NULL,
    `meta` JSON NOT NULL,
    `tested_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`service`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
