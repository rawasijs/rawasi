-- One table: subscription_payments
CREATE TABLE `subscription_payments` (
    `id` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `invoice_id` CHAR(36) NOT NULL,
    `kind` VARCHAR(255) NOT NULL,
    `outcome` VARCHAR(255) NOT NULL,
    `reference` JSON NULL,
    `created_at` DATETIME(3) NOT NULL,

    INDEX `subscription_payments_invoice_id_idx`(`invoice_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `subscription_payments` ADD CONSTRAINT `subscription_payments_invoice_id_fkey` FOREIGN KEY (`invoice_id`) REFERENCES `subscription_invoices`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
