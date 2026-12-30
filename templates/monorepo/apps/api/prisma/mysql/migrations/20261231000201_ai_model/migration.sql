-- CreateTable
CREATE TABLE `ai_settings` (
    `id` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `provider` LONGTEXT NOT NULL,
    `model` LONGTEXT NOT NULL,
    `base_url` LONGTEXT NULL,
    `sealed_key` LONGTEXT NULL,
    `key_hint` LONGTEXT NULL,
    `price_input` INTEGER NOT NULL DEFAULT 0,
    `price_output` INTEGER NOT NULL DEFAULT 0,
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ai_usage` (
    `feature` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `day` DATE NOT NULL,
    `requests` INTEGER NOT NULL DEFAULT 0,
    `input_tokens` BIGINT NOT NULL DEFAULT 0,
    `output_tokens` BIGINT NOT NULL DEFAULT 0,
    `cost_micros` BIGINT NOT NULL DEFAULT 0,
    `estimated_micros` BIGINT NOT NULL DEFAULT 0,

    INDEX `ai_usage_day_idx`(`day`),
    PRIMARY KEY (`feature`, `day`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ai_limits` (
    `feature` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `monthly_limit` INTEGER NULL,
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`feature`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ai_holds` (
    `id` CHAR(36) NOT NULL,
    `feature` LONGTEXT NOT NULL,
    `micros` BIGINT NOT NULL,
    `until_at` DATETIME(3) NOT NULL,

    INDEX `ai_holds_until_at_idx`(`until_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
