-- One table: cms_revisions
CREATE TABLE `cms_revisions` (
    `id` CHAR(36) NOT NULL,
    `kind` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `entry_id` CHAR(36) NOT NULL,
    `version` INTEGER NOT NULL,
    `snapshot` JSON NOT NULL,
    `author_id` CHAR(36) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `cms_revisions_kind_entry_id_created_at_idx`(`kind`, `entry_id`, `created_at`),
    INDEX `cms_revisions_author_id_idx`(`author_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `cms_revisions` ADD CONSTRAINT `cms_revisions_author_id_fkey` FOREIGN KEY (`author_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
