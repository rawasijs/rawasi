-- CreateTable
CREATE TABLE `marketing_conversions` (
    `id` CHAR(36) NOT NULL,
    `event` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `entity_type` VARCHAR(255) NOT NULL,
    `entity_id` CHAR(36) NOT NULL,
    `reference` VARCHAR(255) NULL,
    `value` BIGINT NULL,
    `message_id` CHAR(36) NULL,
    `page_id` CHAR(36) NULL,
    `channel` VARCHAR(255) NULL,
    `campaign` VARCHAR(255) NOT NULL DEFAULT '',
    `utm_source` VARCHAR(255) NULL,
    `utm_medium` VARCHAR(255) NULL,
    `utm_campaign` VARCHAR(255) NULL,
    `utm_term` VARCHAR(255) NULL,
    `utm_content` VARCHAR(255) NULL,
    `referrer` VARCHAR(255) NULL,
    `landing_path` VARCHAR(500) NULL,
    `signals` JSON NULL,
    `day` DATE NOT NULL,
    `happened_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `marketing_conversions_message_id_key`(`message_id`),
    INDEX `marketing_conversions_entity_id_idx`(`entity_id`),
    INDEX `marketing_conversions_page_id_day_idx`(`page_id`, `day`),
    INDEX `marketing_conversions_day_idx`(`day`),
    UNIQUE INDEX `marketing_conversions_event_entity_id_key`(`event`, `entity_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `marketing_deliveries` (
    `id` CHAR(36) NOT NULL,
    `provider` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `conversion_id` CHAR(36) NOT NULL,
    `status` VARCHAR(255) NOT NULL DEFAULT 'pending',
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `error` VARCHAR(500) NULL,
    `sent_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `marketing_deliveries_created_at_idx`(`created_at`),
    UNIQUE INDEX `marketing_deliveries_provider_conversion_id_key`(`provider`, `conversion_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `marketing_connections` (
    `provider` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `enabled` BOOLEAN NOT NULL DEFAULT false,
    `secret` LONGTEXT NULL,
    `test_code` VARCHAR(255) NULL,
    `url` LONGTEXT NULL,
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`provider`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `marketing_pages` (
    `page_id` CHAR(36) NOT NULL,
    `campaign` VARCHAR(255) NULL,
    `audience` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`page_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `marketing_visits` (
    `day` DATE NOT NULL,
    `page` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL DEFAULT '',
    `channel` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `campaign` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL DEFAULT '',
    `started` INTEGER NOT NULL DEFAULT 0,
    `visits` INTEGER NOT NULL DEFAULT 0,
    `contacts` INTEGER NOT NULL DEFAULT 0,

    INDEX `marketing_visits_page_day_idx`(`page`, `day`),
    PRIMARY KEY (`day`, `page`, `channel`, `campaign`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `marketing_spends` (
    `search_text` LONGTEXT GENERATED ALWAYS AS (TRIM(REGEXP_REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(LOWER(REGEXP_REPLACE(CONCAT(COALESCE(`campaign`, ''), ' ', COALESCE(`note`, '')), '[\\x{00ad}\\x{061c}\\x{180e}\\x{200b}-\\x{200f}\\x{202a}-\\x{202e}\\x{2060}-\\x{2064}\\x{2066}-\\x{206f}\\x{feff}\\x{0610}-\\x{061a}\\x{064b}-\\x{065f}\\x{0670}\\x{06d6}-\\x{06ed}\\x{0640}]', '')), 'أ', 'ا'), 'إ', 'ا'), 'آ', 'ا'), 'ٱ', 'ا'), 'ة', 'ه'), 'ى', 'ي'), 'ؤ', 'و'), 'ئ', 'ي'), 'ی', 'ي'), 'ک', 'ك'), '٠', '0'), '١', '1'), '٢', '2'), '٣', '3'), '٤', '4'), '٥', '5'), '٦', '6'), '٧', '7'), '٨', '8'), '٩', '9'), '۰', '0'), '۱', '1'), '۲', '2'), '۳', '3'), '۴', '4'), '۵', '5'), '۶', '6'), '۷', '7'), '۸', '8'), '۹', '9'), '[\\x{0009}-\\x{000d}\\x{0020}-\\x{002f}\\x{003a}-\\x{0040}\\x{005b}-\\x{0060}\\x{007b}-\\x{007e}\\x{00a0}-\\x{00bf}\\x{00d7}\\x{00f7}\\x{060c}\\x{061b}\\x{061e}-\\x{061f}\\x{066a}-\\x{066d}\\x{06d4}\\x{2000}-\\x{206f}\\x{2e00}-\\x{2e7f}\\x{3000}-\\x{3003}]+', ' '))) STORED,
    `id` CHAR(36) NOT NULL,
    `channel` VARCHAR(255) NOT NULL,
    `campaign` VARCHAR(255) NULL,
    `starts_on` DATE NOT NULL,
    `ends_on` DATE NOT NULL,
    `amount` BIGINT NOT NULL,
    `clicks` INTEGER NULL,
    `impressions` INTEGER NULL,
    `note` LONGTEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `marketing_spends_created_at_idx`(`created_at`),
    INDEX `marketing_spends_starts_on_ends_on_idx`(`starts_on`, `ends_on`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `marketing_conversions` ADD CONSTRAINT `marketing_conversions_message_id_fkey` FOREIGN KEY (`message_id`) REFERENCES `cms_messages`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `marketing_conversions` ADD CONSTRAINT `marketing_conversions_page_id_fkey` FOREIGN KEY (`page_id`) REFERENCES `cms_pages`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `marketing_deliveries` ADD CONSTRAINT `marketing_deliveries_conversion_id_fkey` FOREIGN KEY (`conversion_id`) REFERENCES `marketing_conversions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `marketing_pages` ADD CONSTRAINT `marketing_pages_page_id_fkey` FOREIGN KEY (`page_id`) REFERENCES `cms_pages`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
