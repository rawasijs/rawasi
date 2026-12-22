-- Files attached to any record, by its resource and id; the bytes are in storage.
CREATE TABLE `attachments` (
    `id` CHAR(36) NOT NULL,
    -- rawasi:feature organizations
    `organization_id` CHAR(36) NOT NULL,
    -- rawasi:end organizations
    `entity_type` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `entity_id` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `file_name` VARCHAR(255) NOT NULL,
    `content_type` VARCHAR(255) NOT NULL,
    `size` INTEGER NOT NULL,
    `storage_key` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `uploaded_by_id` CHAR(36) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `attachments_storage_key_key`(`storage_key`),
    INDEX `attachments_entity_type_entity_id_created_at_idx`(`entity_type`, `entity_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- rawasi:feature organizations
ALTER TABLE `attachments` ADD CONSTRAINT `attachments_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
-- rawasi:end organizations
ALTER TABLE `attachments` ADD CONSTRAINT `attachments_uploaded_by_id_fkey` FOREIGN KEY (`uploaded_by_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
