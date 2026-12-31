-- CreateTable
CREATE TABLE `approval_types` (
    `id` CHAR(36) NOT NULL,
    `scope_id` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `kind` VARCHAR(255) COLLATE utf8mb4_bin NULL,
    `name` VARCHAR(255) NOT NULL,
    `description` VARCHAR(500) NULL,
    `asks_amount` BOOLEAN NOT NULL DEFAULT false,
    `steps` JSON NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `approval_types_scope_id_kind_idx`(`scope_id`, `kind`),
    UNIQUE INDEX `approval_types_scope_id_name_key`(`scope_id`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `approval_requests` (
    `id` CHAR(36) NOT NULL,
    `scope_id` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `type_id` CHAR(36) NULL,
    `type_name` VARCHAR(255) NOT NULL,
    `subject_type` VARCHAR(255) COLLATE utf8mb4_bin NULL,
    `subject_id` VARCHAR(255) COLLATE utf8mb4_bin NULL,
    `title` VARCHAR(255) NOT NULL,
    `details` VARCHAR(5000) NULL,
    `amount` BIGINT NULL,
    `requester_id` CHAR(36) NULL,
    `steps` JSON NOT NULL,
    `current_step` INTEGER NOT NULL,
    `status` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `decisions` JSON NOT NULL,
    `version` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL,
    `closed_at` DATETIME(3) NULL,

    INDEX `approval_requests_scope_id_status_created_at_idx`(`scope_id`, `status`, `created_at`),
    INDEX `approval_requests_requester_id_created_at_idx`(`requester_id`, `created_at`),
    INDEX `approval_requests_scope_id_subject_type_subject_id_idx`(`scope_id`, `subject_type`, `subject_id`),
    INDEX `approval_requests_type_id_idx`(`type_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `approval_turns` (
    `request_id` CHAR(36) NOT NULL,
    `key` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,

    INDEX `approval_turns_key_idx`(`key`),
    PRIMARY KEY (`request_id`, `key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `approval_delegations` (
    `scope_id` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `user_id` CHAR(36) NOT NULL,
    `delegate_id` CHAR(36) NOT NULL,
    `starts_on` DATE NOT NULL,
    `ends_on` DATE NOT NULL,

    INDEX `approval_delegations_scope_id_delegate_id_idx`(`scope_id`, `delegate_id`),
    PRIMARY KEY (`scope_id`, `user_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `approval_requests` ADD CONSTRAINT `approval_requests_type_id_fkey` FOREIGN KEY (`type_id`) REFERENCES `approval_types`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `approval_requests` ADD CONSTRAINT `approval_requests_requester_id_fkey` FOREIGN KEY (`requester_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `approval_turns` ADD CONSTRAINT `approval_turns_request_id_fkey` FOREIGN KEY (`request_id`) REFERENCES `approval_requests`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `approval_delegations` ADD CONSTRAINT `approval_delegations_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `approval_delegations` ADD CONSTRAINT `approval_delegations_delegate_id_fkey` FOREIGN KEY (`delegate_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
