-- CreateTable
CREATE TABLE `passkeys` (
    `id` CHAR(36) NOT NULL,
    `user_id` CHAR(36) NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `credential_id` LONGTEXT NOT NULL,
    `credential_hash` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `public_key` LONGTEXT NOT NULL,
    `counter` BIGINT NOT NULL DEFAULT 0,
    `transports` JSON NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `last_used_at` DATETIME(3) NULL,

    UNIQUE INDEX `passkeys_credential_hash_key`(`credential_hash`),
    INDEX `passkeys_user_id_idx`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `passkey_challenges` (
    `id` CHAR(36) NOT NULL,
    `challenge` LONGTEXT NOT NULL,
    `user_id` CHAR(36) NULL,
    `expires_at` DATETIME(3) NOT NULL,

    INDEX `passkey_challenges_user_id_idx`(`user_id`),
    INDEX `passkey_challenges_expires_at_idx`(`expires_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `passkeys` ADD CONSTRAINT `passkeys_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `passkey_challenges` ADD CONSTRAINT `passkey_challenges_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
