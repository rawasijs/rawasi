-- One table: subscription_invoices
CREATE TABLE `subscription_invoices` (
    `id` CHAR(36) NOT NULL,
    `subscription_id` CHAR(36) NOT NULL,
    `subscriber_id` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `reason` VARCHAR(255) NOT NULL,
    `lines` JSON NOT NULL,
    `total` BIGINT NOT NULL,
    `vat` BIGINT NOT NULL,
    `status` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `payment_id` VARCHAR(255) NULL,
    `payment_reference` JSON NULL,
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `attention` LONGTEXT NULL,
    `created_at` DATETIME(3) NOT NULL,
    `paid_at` DATETIME(3) NULL,

    INDEX `subscription_invoices_subscription_id_status_created_at_idx`(`subscription_id`, `status`, `created_at`),
    INDEX `subscription_invoices_subscriber_id_created_at_idx`(`subscriber_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `subscription_invoices` ADD CONSTRAINT `subscription_invoices_subscription_id_fkey` FOREIGN KEY (`subscription_id`) REFERENCES `subscriptions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
