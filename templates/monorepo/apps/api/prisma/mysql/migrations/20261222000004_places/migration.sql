-- CreateTable
CREATE TABLE `countries` (
    `search_text` LONGTEXT GENERATED ALWAYS AS (TRIM(REGEXP_REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(LOWER(REGEXP_REPLACE(CONCAT(`name`, ' ', `name_en`, ' ', COALESCE(`nationality`, ''), ' ', COALESCE(`nationality_en`, '')), '[\\x{00ad}\\x{061c}\\x{180e}\\x{200b}-\\x{200f}\\x{202a}-\\x{202e}\\x{2060}-\\x{2064}\\x{2066}-\\x{206f}\\x{feff}\\x{0610}-\\x{061a}\\x{064b}-\\x{065f}\\x{0670}\\x{06d6}-\\x{06ed}\\x{0640}]', '')), 'أ', 'ا'), 'إ', 'ا'), 'آ', 'ا'), 'ٱ', 'ا'), 'ة', 'ه'), 'ى', 'ي'), 'ؤ', 'و'), 'ئ', 'ي'), 'ی', 'ي'), 'ک', 'ك'), '٠', '0'), '١', '1'), '٢', '2'), '٣', '3'), '٤', '4'), '٥', '5'), '٦', '6'), '٧', '7'), '٨', '8'), '٩', '9'), '۰', '0'), '۱', '1'), '۲', '2'), '۳', '3'), '۴', '4'), '۵', '5'), '۶', '6'), '۷', '7'), '۸', '8'), '۹', '9'), '[\\x{0009}-\\x{000d}\\x{0020}-\\x{002f}\\x{003a}-\\x{0040}\\x{005b}-\\x{0060}\\x{007b}-\\x{007e}\\x{00a0}-\\x{00bf}\\x{00d7}\\x{00f7}\\x{060c}\\x{061b}\\x{061e}-\\x{061f}\\x{066a}-\\x{066d}\\x{06d4}\\x{2000}-\\x{206f}\\x{2e00}-\\x{2e7f}\\x{3000}-\\x{3003}]+', ' '))) STORED,
    `id` CHAR(36) NOT NULL,
    `code` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `name_en` VARCHAR(255) NOT NULL,
    `nationality` VARCHAR(255) NULL,
    `nationality_en` VARCHAR(255) NULL,
    `dial_code` VARCHAR(255) NULL,

    UNIQUE INDEX `countries_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `regions` (
    `search_text` LONGTEXT GENERATED ALWAYS AS (TRIM(REGEXP_REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(LOWER(REGEXP_REPLACE(CONCAT(`name`, ' ', `name_en`), '[\\x{00ad}\\x{061c}\\x{180e}\\x{200b}-\\x{200f}\\x{202a}-\\x{202e}\\x{2060}-\\x{2064}\\x{2066}-\\x{206f}\\x{feff}\\x{0610}-\\x{061a}\\x{064b}-\\x{065f}\\x{0670}\\x{06d6}-\\x{06ed}\\x{0640}]', '')), 'أ', 'ا'), 'إ', 'ا'), 'آ', 'ا'), 'ٱ', 'ا'), 'ة', 'ه'), 'ى', 'ي'), 'ؤ', 'و'), 'ئ', 'ي'), 'ی', 'ي'), 'ک', 'ك'), '٠', '0'), '١', '1'), '٢', '2'), '٣', '3'), '٤', '4'), '٥', '5'), '٦', '6'), '٧', '7'), '٨', '8'), '٩', '9'), '۰', '0'), '۱', '1'), '۲', '2'), '۳', '3'), '۴', '4'), '۵', '5'), '۶', '6'), '۷', '7'), '۸', '8'), '۹', '9'), '[\\x{0009}-\\x{000d}\\x{0020}-\\x{002f}\\x{003a}-\\x{0040}\\x{005b}-\\x{0060}\\x{007b}-\\x{007e}\\x{00a0}-\\x{00bf}\\x{00d7}\\x{00f7}\\x{060c}\\x{061b}\\x{061e}-\\x{061f}\\x{066a}-\\x{066d}\\x{06d4}\\x{2000}-\\x{206f}\\x{2e00}-\\x{2e7f}\\x{3000}-\\x{3003}]+', ' '))) STORED,
    `id` CHAR(36) NOT NULL,
    `code` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `country_id` CHAR(36) NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `name_en` VARCHAR(255) NOT NULL,

    UNIQUE INDEX `regions_code_key`(`code`),
    INDEX `regions_country_id_idx`(`country_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `governorates` (
    `search_text` LONGTEXT GENERATED ALWAYS AS (TRIM(REGEXP_REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(LOWER(REGEXP_REPLACE(CONCAT(`name`, ' ', `name_en`), '[\\x{00ad}\\x{061c}\\x{180e}\\x{200b}-\\x{200f}\\x{202a}-\\x{202e}\\x{2060}-\\x{2064}\\x{2066}-\\x{206f}\\x{feff}\\x{0610}-\\x{061a}\\x{064b}-\\x{065f}\\x{0670}\\x{06d6}-\\x{06ed}\\x{0640}]', '')), 'أ', 'ا'), 'إ', 'ا'), 'آ', 'ا'), 'ٱ', 'ا'), 'ة', 'ه'), 'ى', 'ي'), 'ؤ', 'و'), 'ئ', 'ي'), 'ی', 'ي'), 'ک', 'ك'), '٠', '0'), '١', '1'), '٢', '2'), '٣', '3'), '٤', '4'), '٥', '5'), '٦', '6'), '٧', '7'), '٨', '8'), '٩', '9'), '۰', '0'), '۱', '1'), '۲', '2'), '۳', '3'), '۴', '4'), '۵', '5'), '۶', '6'), '۷', '7'), '۸', '8'), '۹', '9'), '[\\x{0009}-\\x{000d}\\x{0020}-\\x{002f}\\x{003a}-\\x{0040}\\x{005b}-\\x{0060}\\x{007b}-\\x{007e}\\x{00a0}-\\x{00bf}\\x{00d7}\\x{00f7}\\x{060c}\\x{061b}\\x{061e}-\\x{061f}\\x{066a}-\\x{066d}\\x{06d4}\\x{2000}-\\x{206f}\\x{2e00}-\\x{2e7f}\\x{3000}-\\x{3003}]+', ' '))) STORED,
    `id` CHAR(36) NOT NULL,
    `code` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `region_id` CHAR(36) NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `name_en` VARCHAR(255) NOT NULL,
    `is_region_seat` BOOLEAN NOT NULL DEFAULT false,

    UNIQUE INDEX `governorates_code_key`(`code`),
    INDEX `governorates_region_id_idx`(`region_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cities` (
    `search_text` LONGTEXT GENERATED ALWAYS AS (TRIM(REGEXP_REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(LOWER(REGEXP_REPLACE(CONCAT(`name`, ' ', `name_en`), '[\\x{00ad}\\x{061c}\\x{180e}\\x{200b}-\\x{200f}\\x{202a}-\\x{202e}\\x{2060}-\\x{2064}\\x{2066}-\\x{206f}\\x{feff}\\x{0610}-\\x{061a}\\x{064b}-\\x{065f}\\x{0670}\\x{06d6}-\\x{06ed}\\x{0640}]', '')), 'أ', 'ا'), 'إ', 'ا'), 'آ', 'ا'), 'ٱ', 'ا'), 'ة', 'ه'), 'ى', 'ي'), 'ؤ', 'و'), 'ئ', 'ي'), 'ی', 'ي'), 'ک', 'ك'), '٠', '0'), '١', '1'), '٢', '2'), '٣', '3'), '٤', '4'), '٥', '5'), '٦', '6'), '٧', '7'), '٨', '8'), '٩', '9'), '۰', '0'), '۱', '1'), '۲', '2'), '۳', '3'), '۴', '4'), '۵', '5'), '۶', '6'), '۷', '7'), '۸', '8'), '۹', '9'), '[\\x{0009}-\\x{000d}\\x{0020}-\\x{002f}\\x{003a}-\\x{0040}\\x{005b}-\\x{0060}\\x{007b}-\\x{007e}\\x{00a0}-\\x{00bf}\\x{00d7}\\x{00f7}\\x{060c}\\x{061b}\\x{061e}-\\x{061f}\\x{066a}-\\x{066d}\\x{06d4}\\x{2000}-\\x{206f}\\x{2e00}-\\x{2e7f}\\x{3000}-\\x{3003}]+', ' '))) STORED,
    `id` CHAR(36) NOT NULL,
    `code` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `region_id` CHAR(36) NOT NULL,
    `governorate_id` CHAR(36) NULL,
    `name` VARCHAR(255) NOT NULL,
    `name_en` VARCHAR(255) NOT NULL,
    `lat` DOUBLE NULL,
    `lng` DOUBLE NULL,

    UNIQUE INDEX `cities_code_key`(`code`),
    INDEX `cities_region_id_idx`(`region_id`),
    INDEX `cities_governorate_id_idx`(`governorate_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `regions` ADD CONSTRAINT `regions_country_id_fkey` FOREIGN KEY (`country_id`) REFERENCES `countries`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `governorates` ADD CONSTRAINT `governorates_region_id_fkey` FOREIGN KEY (`region_id`) REFERENCES `regions`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cities` ADD CONSTRAINT `cities_region_id_fkey` FOREIGN KEY (`region_id`) REFERENCES `regions`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cities` ADD CONSTRAINT `cities_governorate_id_fkey` FOREIGN KEY (`governorate_id`) REFERENCES `governorates`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
