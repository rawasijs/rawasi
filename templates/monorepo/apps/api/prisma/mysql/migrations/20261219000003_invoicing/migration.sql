-- Tax invoices and credit notes, the seller's legal details, the numbering and the ZATCA unit.
-- search_text is what people search it by: @rawasi/shared's searchKey, kept by the database.
CREATE TABLE `invoicing_sellers` (
    `id` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `legal_name` VARCHAR(255) NOT NULL DEFAULT '',
    `name_en` VARCHAR(255) NULL,
    `vat_number` VARCHAR(255) NOT NULL DEFAULT '',
    `cr_number` VARCHAR(255) NOT NULL DEFAULT '',
    `street` VARCHAR(255) NOT NULL DEFAULT '',
    `building_number` VARCHAR(255) NOT NULL DEFAULT '',
    `additional_number` VARCHAR(255) NOT NULL DEFAULT '',
    `district` VARCHAR(255) NOT NULL DEFAULT '',
    `city` VARCHAR(255) NOT NULL DEFAULT '',
    `postal_code` VARCHAR(255) NOT NULL DEFAULT '',
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `invoicing_counters` (
    `seller_id` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `period` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `value` INTEGER NOT NULL,

    PRIMARY KEY (`seller_id`, `name`, `period`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `invoicing_invoices` (
    `search_text` LONGTEXT GENERATED ALWAYS AS (TRIM(REGEXP_REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(LOWER(REGEXP_REPLACE(CONCAT(COALESCE(`number`, ''), ' ', COALESCE(JSON_VALUE(`buyer`, '$."name"'), '')), '[\\x{00ad}\\x{061c}\\x{180e}\\x{200b}-\\x{200f}\\x{202a}-\\x{202e}\\x{2060}-\\x{2064}\\x{2066}-\\x{206f}\\x{feff}\\x{0610}-\\x{061a}\\x{064b}-\\x{065f}\\x{0670}\\x{06d6}-\\x{06ed}\\x{0640}]', '')), 'أ', 'ا'), 'إ', 'ا'), 'آ', 'ا'), 'ٱ', 'ا'), 'ة', 'ه'), 'ى', 'ي'), 'ؤ', 'و'), 'ئ', 'ي'), 'ی', 'ي'), 'ک', 'ك'), '٠', '0'), '١', '1'), '٢', '2'), '٣', '3'), '٤', '4'), '٥', '5'), '٦', '6'), '٧', '7'), '٨', '8'), '٩', '9'), '۰', '0'), '۱', '1'), '۲', '2'), '۳', '3'), '۴', '4'), '۵', '5'), '۶', '6'), '۷', '7'), '۸', '8'), '۹', '9'), '[\\x{0009}-\\x{000d}\\x{0020}-\\x{002f}\\x{003a}-\\x{0040}\\x{005b}-\\x{0060}\\x{007b}-\\x{007e}\\x{00a0}-\\x{00bf}\\x{00d7}\\x{00f7}\\x{060c}\\x{061b}\\x{061e}-\\x{061f}\\x{066a}-\\x{066d}\\x{06d4}\\x{2000}-\\x{206f}\\x{2e00}-\\x{2e7f}\\x{3000}-\\x{3003}]+', ' '))) STORED,
    `id` CHAR(36) NOT NULL,
    `seller_id` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `kind` VARCHAR(255) NOT NULL,
    `status` VARCHAR(255) NOT NULL,
    `number` VARCHAR(255) COLLATE utf8mb4_bin NULL,
    `type` VARCHAR(255) NOT NULL,
    `buyer` JSON NOT NULL,
    `lines` JSON NOT NULL,
    `exemptions` JSON NULL,
    `notes` VARCHAR(1000) NULL,
    `payment_means` VARCHAR(255) NOT NULL DEFAULT '10',
    `net` INTEGER NOT NULL DEFAULT 0,
    `vat_total` INTEGER NOT NULL DEFAULT 0,
    `grand_total` INTEGER NOT NULL DEFAULT 0,
    `issued_at` DATETIME(3) NULL,
    `issued_by_id` VARCHAR(255) NULL,
    `corrects_id` CHAR(36) NULL,
    `correction_reason` VARCHAR(500) NULL,
    `qr` LONGTEXT NULL,
    `zatca_uuid` CHAR(36) NULL,
    `zatca_counter` INTEGER NULL,
    `zatca_hash` VARCHAR(255) NULL,
    `zatca_xml` LONGTEXT NULL,
    `zatca_status` VARCHAR(255) NOT NULL DEFAULT 'off',
    `zatca_errors` JSON NULL,
    `zatca_sent_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `invoicing_invoices_seller_id_created_at_idx`(`seller_id`, `created_at`),
    UNIQUE INDEX `invoicing_invoices_seller_id_number_key`(`seller_id`, `number`),
    UNIQUE INDEX `invoicing_invoices_seller_id_zatca_counter_key`(`seller_id`, `zatca_counter`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `zatca_units` (
    `id` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `record` JSON NOT NULL,
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `invoicing_invoices` ADD CONSTRAINT `invoicing_invoices_corrects_id_fkey` FOREIGN KEY (`corrects_id`) REFERENCES `invoicing_invoices`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
