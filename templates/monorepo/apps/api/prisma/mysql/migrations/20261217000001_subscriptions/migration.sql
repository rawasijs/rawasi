-- One table: subscriptions
CREATE TABLE `subscriptions` (
    `id` CHAR(36) NOT NULL,
    `subscriber_id` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `plan` VARCHAR(255) NOT NULL,
    `interval` VARCHAR(255) NOT NULL,
    `quantity` INTEGER NOT NULL,
    `status` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `anchor` DATE NOT NULL,
    `period_start` DATE NOT NULL,
    `period_end` DATE NOT NULL,
    `trial_end` DATE NULL,
    `cancel_at_period_end` BOOLEAN NOT NULL DEFAULT false,
    `ended_on` DATE NULL,
    `failed_attempts` INTEGER NOT NULL DEFAULT 0,
    `retry_on` DATE NULL,
    `pending_change` JSON NULL,
    `discount` JSON NULL,
    `card` JSON NULL,
    `version` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL,

    INDEX `subscriptions_subscriber_id_created_at_idx`(`subscriber_id`, `created_at`),
    INDEX `subscriptions_status_period_end_idx`(`status`, `period_end`),
    INDEX `subscriptions_status_retry_on_idx`(`status`, `retry_on`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
