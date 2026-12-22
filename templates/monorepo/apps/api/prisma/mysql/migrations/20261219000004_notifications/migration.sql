-- The bell (notifications), what was sent on every channel (masked), and what people turned off.
CREATE TABLE `notifications` (
    `id` CHAR(36) NOT NULL,
    `user_id` CHAR(36) NOT NULL,
    `template_key` VARCHAR(255) NOT NULL,
    `title` LONGTEXT NOT NULL,
    `body` LONGTEXT NOT NULL,
    `link` LONGTEXT NULL,
    `read_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `notifications_user_id_created_at_idx`(`user_id`, `created_at`),
    INDEX `notifications_user_id_read_at_idx`(`user_id`, `read_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `notification_deliveries` (
    `id` CHAR(36) NOT NULL,
    `channel` VARCHAR(255) NOT NULL,
    `template_key` VARCHAR(255) NOT NULL,
    `recipient` VARCHAR(255) NOT NULL,
    `provider` VARCHAR(255) NOT NULL,
    `status` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `reason` LONGTEXT NULL,
    `retriable` BOOLEAN NULL,
    `provider_message_id` LONGTEXT NULL,
    `at` DATETIME(3) NOT NULL,
    `subject_type` VARCHAR(255) COLLATE utf8mb4_bin NULL,
    `subject_id` VARCHAR(255) COLLATE utf8mb4_bin NULL,
    `segments` INTEGER NULL,

    INDEX `notification_deliveries_at_idx`(`at`),
    INDEX `notification_deliveries_status_at_idx`(`status`, `at`),
    INDEX `notification_deliveries_subject_type_subject_id_idx`(`subject_type`, `subject_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `notification_opt_outs` (
    `user_id` CHAR(36) NOT NULL,
    `template_key` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `channel` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`user_id`, `template_key`, `channel`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `notifications` ADD CONSTRAINT `notifications_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `notification_opt_outs` ADD CONSTRAINT `notification_opt_outs_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
