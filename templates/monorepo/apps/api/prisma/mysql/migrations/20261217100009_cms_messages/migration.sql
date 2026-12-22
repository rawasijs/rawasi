-- One table: cms_messages
-- search_text is what people search it by: @rawasi/shared's searchKey, kept by the database.
CREATE TABLE `cms_messages` (
    `search_text` LONGTEXT GENERATED ALWAYS AS (TRIM(REGEXP_REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(LOWER(REGEXP_REPLACE(CONCAT(`name`, ' ', COALESCE(`email`, ''), ' ', COALESCE(`subject`, ''), ' ', `body`), '[\\x{00ad}\\x{061c}\\x{180e}\\x{200b}-\\x{200f}\\x{202a}-\\x{202e}\\x{2060}-\\x{2064}\\x{2066}-\\x{206f}\\x{feff}\\x{0610}-\\x{061a}\\x{064b}-\\x{065f}\\x{0670}\\x{06d6}-\\x{06ed}\\x{0640}]', '')), 'أ', 'ا'), 'إ', 'ا'), 'آ', 'ا'), 'ٱ', 'ا'), 'ة', 'ه'), 'ى', 'ي'), 'ؤ', 'و'), 'ئ', 'ي'), 'ی', 'ي'), 'ک', 'ك'), '٠', '0'), '١', '1'), '٢', '2'), '٣', '3'), '٤', '4'), '٥', '5'), '٦', '6'), '٧', '7'), '٨', '8'), '٩', '9'), '۰', '0'), '۱', '1'), '۲', '2'), '۳', '3'), '۴', '4'), '۵', '5'), '۶', '6'), '۷', '7'), '۸', '8'), '۹', '9'), '[\\x{0009}-\\x{000d}\\x{0020}-\\x{002f}\\x{003a}-\\x{0040}\\x{005b}-\\x{0060}\\x{007b}-\\x{007e}\\x{00a0}-\\x{00bf}\\x{00d7}\\x{00f7}\\x{060c}\\x{061b}\\x{061e}-\\x{061f}\\x{066a}-\\x{066d}\\x{06d4}\\x{2000}-\\x{206f}\\x{2e00}-\\x{2e7f}\\x{3000}-\\x{3003}]+', ' '))) STORED,
    `id` CHAR(36) NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `email` VARCHAR(255) NULL,
    `mobile` VARCHAR(255) NULL,
    `subject` VARCHAR(255) NULL,
    `body` LONGTEXT NOT NULL,
    `locale` VARCHAR(255) NOT NULL DEFAULT 'ar',
    `read_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `cms_messages_created_at_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
