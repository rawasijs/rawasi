-- One table: invitations, to an organization with one of its roles.
CREATE TABLE `invitations` (
    `id` CHAR(36) NOT NULL,
    `organization_id` CHAR(36) NOT NULL,
    `email` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `role_id` CHAR(36) NULL,
    `locale` VARCHAR(255) NOT NULL DEFAULT 'ar',
    `token_hash` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `invited_by_id` CHAR(36) NULL,
    `sent_at` DATETIME(3) NULL,
    `expires_at` DATETIME(3) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `invitations_token_hash_key`(`token_hash`),
    INDEX `invitations_role_id_idx`(`role_id`),
    INDEX `invitations_invited_by_id_idx`(`invited_by_id`),
    UNIQUE INDEX `invitations_organization_id_email_key`(`organization_id`, `email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `invitations` ADD CONSTRAINT `invitations_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `invitations` ADD CONSTRAINT `invitations_role_id_fkey` FOREIGN KEY (`role_id`) REFERENCES `organization_roles`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `invitations` ADD CONSTRAINT `invitations_invited_by_id_fkey` FOREIGN KEY (`invited_by_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
