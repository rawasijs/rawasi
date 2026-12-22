-- Each organization's WhatsApp number (its token sealed), and the messages in and out of it.
CREATE TABLE `whatsapp_numbers` (
    `organization_id` CHAR(36) NOT NULL,
    `phone_number_id` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `display_phone` VARCHAR(255) NOT NULL,
    `verified_name` LONGTEXT NULL,
    `access_token` LONGTEXT NOT NULL,
    `connected_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `whatsapp_numbers_phone_number_id_key`(`phone_number_id`),
    PRIMARY KEY (`organization_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `whatsapp_messages` (
    `id` CHAR(36) NOT NULL,
    `organization_id` CHAR(36) NOT NULL,
    `phone_number_id` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `wa_message_id` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `direction` VARCHAR(255) NOT NULL,
    `contact` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `contact_name` LONGTEXT NULL,
    `type` VARCHAR(255) NOT NULL,
    `text` LONGTEXT NULL,
    `media` JSON NULL,
    `status` VARCHAR(255) NULL,
    `error` JSON NULL,
    `sent_by_id` CHAR(36) NULL,
    `at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `whatsapp_messages_wa_message_id_key`(`wa_message_id`),
    INDEX `whatsapp_messages_organization_id_contact_at_idx`(`organization_id`, `contact`, `at`),
    INDEX `whatsapp_messages_phone_number_id_contact_at_idx`(`phone_number_id`, `contact`, `at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `whatsapp_numbers` ADD CONSTRAINT `whatsapp_numbers_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `whatsapp_messages` ADD CONSTRAINT `whatsapp_messages_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `whatsapp_messages` ADD CONSTRAINT `whatsapp_messages_sent_by_id_fkey` FOREIGN KEY (`sent_by_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
