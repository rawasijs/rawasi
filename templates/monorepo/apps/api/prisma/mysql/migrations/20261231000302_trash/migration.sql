-- What was deleted, as it was, for 30 days.
CREATE TABLE `trash_items` (
    `id` CHAR(36) NOT NULL,
    `type` VARCHAR(255) NOT NULL,
    `entity_id` LONGTEXT NOT NULL,
    `title` VARCHAR(300) NOT NULL,
    -- rawasi:feature organizations
    `organization_id` CHAR(36) NULL,
    -- rawasi:end organizations
    `data` JSON NOT NULL,
    `files` JSON NOT NULL,
    `deleted_at` DATETIME(3) NOT NULL,
    `deleted_by_id` CHAR(36) NULL,

    INDEX `trash_items_deleted_at_idx`(`deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- rawasi:feature organizations
CREATE INDEX `trash_items_organization_id_deleted_at_idx` ON `trash_items`(`organization_id`, `deleted_at`);
-- rawasi:end organizations
-- rawasi:feature organizations
ALTER TABLE `trash_items` ADD CONSTRAINT `trash_items_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
-- rawasi:end organizations
ALTER TABLE `trash_items` ADD CONSTRAINT `trash_items_deleted_by_id_fkey` FOREIGN KEY (`deleted_by_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
