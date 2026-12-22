-- One table: cms_pages
CREATE TABLE `cms_pages` (
    `id` CHAR(36) NOT NULL,
    `locale` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL DEFAULT 'ar',
    `slug` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `title` VARCHAR(255) NOT NULL,
    `summary` VARCHAR(500) NULL,
    `blocks` JSON NOT NULL,
    `media_ids` JSON NOT NULL,
    `excerpt` VARCHAR(500) NOT NULL DEFAULT '',
    `search_text` LONGTEXT NOT NULL,
    `status` ENUM('draft', 'published', 'archived') NOT NULL DEFAULT 'draft',
    `published_at` DATETIME(3) NULL,
    `seo_title` VARCHAR(255) NULL,
    `seo_description` VARCHAR(300) NULL,
    `noindex` BOOLEAN NOT NULL DEFAULT false,
    `cover_id` CHAR(36) NULL,
    `translation_of_id` CHAR(36) NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `updated_by_id` CHAR(36) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `cms_pages_status_published_at_idx`(`status`, `published_at`),
    INDEX `cms_pages_cover_id_idx`(`cover_id`),
    INDEX `cms_pages_updated_by_id_idx`(`updated_by_id`),
    UNIQUE INDEX `cms_pages_locale_slug_key`(`locale`, `slug`),
    UNIQUE INDEX `cms_pages_translation_of_id_locale_key`(`translation_of_id`, `locale`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `cms_pages` ADD CONSTRAINT `cms_pages_cover_id_fkey` FOREIGN KEY (`cover_id`) REFERENCES `cms_media`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `cms_pages` ADD CONSTRAINT `cms_pages_translation_of_id_fkey` FOREIGN KEY (`translation_of_id`) REFERENCES `cms_pages`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `cms_pages` ADD CONSTRAINT `cms_pages_updated_by_id_fkey` FOREIGN KEY (`updated_by_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
