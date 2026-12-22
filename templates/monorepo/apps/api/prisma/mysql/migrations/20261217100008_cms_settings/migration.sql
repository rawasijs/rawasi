-- One table: cms_settings
CREATE TABLE `cms_settings` (
    `id` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL DEFAULT 'site',
    `name` JSON NOT NULL,
    `tagline` JSON NULL,
    `description` JSON NULL,
    `address` JSON NULL,
    `logo_id` CHAR(36) NULL,
    `home_page_id` CHAR(36) NULL,
    `dark_logo_id` CHAR(36) NULL,
    `icon_id` CHAR(36) NULL,
    `look` JSON NOT NULL,
    `seo` JSON NOT NULL,
    `email` VARCHAR(255) NULL,
    `phone` VARCHAR(255) NULL,
    `whatsapp` VARCHAR(255) NULL,
    `social` JSON NOT NULL,
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `cms_settings_logo_id_idx`(`logo_id`),
    INDEX `cms_settings_home_page_id_idx`(`home_page_id`),
    INDEX `cms_settings_dark_logo_id_idx`(`dark_logo_id`),
    INDEX `cms_settings_icon_id_idx`(`icon_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `cms_settings` ADD CONSTRAINT `cms_settings_logo_id_fkey` FOREIGN KEY (`logo_id`) REFERENCES `cms_media`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `cms_settings` ADD CONSTRAINT `cms_settings_dark_logo_id_fkey` FOREIGN KEY (`dark_logo_id`) REFERENCES `cms_media`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `cms_settings` ADD CONSTRAINT `cms_settings_icon_id_fkey` FOREIGN KEY (`icon_id`) REFERENCES `cms_media`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `cms_settings` ADD CONSTRAINT `cms_settings_home_page_id_fkey` FOREIGN KEY (`home_page_id`) REFERENCES `cms_pages`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
