-- CreateTable
CREATE TABLE `visitor_chat_settings` (
    `id` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `settings` JSON NOT NULL,
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `visitor_chats` (
    `id` CHAR(36) NOT NULL,
    `token_hash` LONGTEXT NOT NULL,
    `visitor` LONGTEXT NOT NULL,
    `locale` VARCHAR(255) NOT NULL DEFAULT 'ar',
    `page` LONGTEXT NULL,
    `title` LONGTEXT NOT NULL,
    `questions` INTEGER NOT NULL DEFAULT 0,
    `handed_over` BOOLEAN NOT NULL DEFAULT false,
    `message_id` CHAR(36) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `last_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `visitor_chats_last_at_idx`(`last_at`),
    INDEX `visitor_chats_message_id_idx`(`message_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `visitor_chat_messages` (
    `id` CHAR(36) NOT NULL,
    `chat_id` CHAR(36) NOT NULL,
    `role` LONGTEXT NOT NULL,
    `text` LONGTEXT NOT NULL,
    `search_text` LONGTEXT GENERATED ALWAYS AS (TRIM(REGEXP_REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(LOWER(REGEXP_REPLACE(`text`, '[\\x{00ad}\\x{061c}\\x{180e}\\x{200b}-\\x{200f}\\x{202a}-\\x{202e}\\x{2060}-\\x{2064}\\x{2066}-\\x{206f}\\x{feff}\\x{0610}-\\x{061a}\\x{064b}-\\x{065f}\\x{0670}\\x{06d6}-\\x{06ed}\\x{0640}]', '')), 'أ', 'ا'), 'إ', 'ا'), 'آ', 'ا'), 'ٱ', 'ا'), 'ة', 'ه'), 'ى', 'ي'), 'ؤ', 'و'), 'ئ', 'ي'), 'ی', 'ي'), 'ک', 'ك'), '٠', '0'), '١', '1'), '٢', '2'), '٣', '3'), '٤', '4'), '٥', '5'), '٦', '6'), '٧', '7'), '٨', '8'), '٩', '9'), '۰', '0'), '۱', '1'), '۲', '2'), '۳', '3'), '۴', '4'), '۵', '5'), '۶', '6'), '۷', '7'), '۸', '8'), '۹', '9'), '[\\x{0009}-\\x{000d}\\x{0020}-\\x{002f}\\x{003a}-\\x{0040}\\x{005b}-\\x{0060}\\x{007b}-\\x{007e}\\x{00a0}-\\x{00bf}\\x{00d7}\\x{00f7}\\x{060c}\\x{061b}\\x{061e}-\\x{061f}\\x{066a}-\\x{066d}\\x{06d4}\\x{2000}-\\x{206f}\\x{2e00}-\\x{2e7f}\\x{3000}-\\x{3003}]+', ' '))) STORED,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `visitor_chat_messages_chat_id_created_at_idx`(`chat_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `visitor_chat_counts` (
    `day` DATE NOT NULL,
    `who` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `questions` INTEGER NOT NULL DEFAULT 0,

    PRIMARY KEY (`day`, `who`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `visitor_chats` ADD CONSTRAINT `visitor_chats_message_id_fkey` FOREIGN KEY (`message_id`) REFERENCES `cms_messages`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `visitor_chat_messages` ADD CONSTRAINT `visitor_chat_messages_chat_id_fkey` FOREIGN KEY (`chat_id`) REFERENCES `visitor_chats`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
