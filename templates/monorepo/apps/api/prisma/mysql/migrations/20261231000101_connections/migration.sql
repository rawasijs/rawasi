-- CreateTable
CREATE TABLE `connections` (
    `id` CHAR(36) NOT NULL,
    `scope_id` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `held_by` VARCHAR(255) NOT NULL,
    `user_id` CHAR(36) NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `kind` VARCHAR(255) NOT NULL,
    `client_id` CHAR(36) NULL,
    `permissions` JSON NOT NULL,
    `hint` VARCHAR(255) NULL,
    `expires_at` DATETIME(3) NULL,
    `last_used_at` DATETIME(3) NULL,
    `revoked_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `connections_scope_id_created_at_idx`(`scope_id`, `created_at`),
    INDEX `connections_user_id_idx`(`user_id`),
    INDEX `connections_client_id_idx`(`client_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `connection_tokens` (
    `id` CHAR(36) NOT NULL,
    `connection_id` CHAR(36) NOT NULL,
    `kind` VARCHAR(255) NOT NULL,
    `token_hash` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `expires_at` DATETIME(3) NULL,
    `used_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `connection_tokens_token_hash_key`(`token_hash`),
    INDEX `connection_tokens_connection_id_idx`(`connection_id`),
    INDEX `connection_tokens_expires_at_idx`(`expires_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `connection_calls` (
    `id` CHAR(36) NOT NULL,
    `connection_id` CHAR(36) NOT NULL,
    `scope_id` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `method` VARCHAR(255) NOT NULL,
    `path` VARCHAR(500) NOT NULL,
    `record_id` CHAR(36) NULL,
    `status` INTEGER NOT NULL,
    `ms` INTEGER NOT NULL,
    `at` DATETIME(3) NOT NULL,

    INDEX `connection_calls_scope_id_at_idx`(`scope_id`, `at`),
    INDEX `connection_calls_connection_id_at_idx`(`connection_id`, `at`),
    INDEX `connection_calls_at_idx`(`at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `oauth_clients` (
    `id` CHAR(36) NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `redirect_uris` JSON NOT NULL,
    `secret_hash` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `oauth_clients_created_at_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `oauth_codes` (
    `id` CHAR(36) NOT NULL,
    `code_hash` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `client_id` CHAR(36) NOT NULL,
    `user_id` CHAR(36) NOT NULL,
    `scope_id` VARCHAR(255) NOT NULL,
    `held_by` VARCHAR(255) NOT NULL,
    `permissions` JSON NOT NULL,
    `redirect_uri` VARCHAR(1000) NOT NULL,
    `code_challenge` VARCHAR(255) NULL,
    `expires_at` DATETIME(3) NOT NULL,
    `used_at` DATETIME(3) NULL,
    `connection_id` CHAR(36) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `oauth_codes_code_hash_key`(`code_hash`),
    INDEX `oauth_codes_client_id_idx`(`client_id`),
    INDEX `oauth_codes_user_id_idx`(`user_id`),
    INDEX `oauth_codes_connection_id_idx`(`connection_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `connections` ADD CONSTRAINT `connections_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `connections` ADD CONSTRAINT `connections_client_id_fkey` FOREIGN KEY (`client_id`) REFERENCES `oauth_clients`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `connection_tokens` ADD CONSTRAINT `connection_tokens_connection_id_fkey` FOREIGN KEY (`connection_id`) REFERENCES `connections`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `connection_calls` ADD CONSTRAINT `connection_calls_connection_id_fkey` FOREIGN KEY (`connection_id`) REFERENCES `connections`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `oauth_codes` ADD CONSTRAINT `oauth_codes_client_id_fkey` FOREIGN KEY (`client_id`) REFERENCES `oauth_clients`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `oauth_codes` ADD CONSTRAINT `oauth_codes_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `oauth_codes` ADD CONSTRAINT `oauth_codes_connection_id_fkey` FOREIGN KEY (`connection_id`) REFERENCES `connections`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
