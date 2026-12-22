-- One table: cms_old_slugs
CREATE TABLE `cms_old_slugs` (
    `id` CHAR(36) NOT NULL,
    `kind` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `locale` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `slug` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `page_id` CHAR(36) NULL,
    `post_id` CHAR(36) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `cms_old_slugs_page_id_idx`(`page_id`),
    INDEX `cms_old_slugs_post_id_idx`(`post_id`),
    UNIQUE INDEX `cms_old_slugs_kind_locale_slug_key`(`kind`, `locale`, `slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `cms_old_slugs` ADD CONSTRAINT `cms_old_slugs_page_id_fkey` FOREIGN KEY (`page_id`) REFERENCES `cms_pages`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `cms_old_slugs` ADD CONSTRAINT `cms_old_slugs_post_id_fkey` FOREIGN KEY (`post_id`) REFERENCES `cms_posts`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
