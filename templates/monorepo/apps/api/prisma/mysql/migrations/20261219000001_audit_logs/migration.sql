-- The activity log (@rawasi/audit): written by the services, never changed by the app.
CREATE TABLE `audit_logs` (
    `id` CHAR(36) NOT NULL,
    `entity_type` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `entity_id` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `action` VARCHAR(255) NOT NULL,
    `description` LONGTEXT NULL,
    `changes` JSON NOT NULL,
    `snapshot` JSON NULL,
    `actor_type` VARCHAR(255) NOT NULL,
    `actor_id` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `on_behalf_of` VARCHAR(255) NULL,
    `scope_id` VARCHAR(255) COLLATE utf8mb4_bin NULL,
    `request_id` VARCHAR(255) NULL,
    `ip` VARCHAR(255) NULL,
    `metadata` JSON NULL,
    `at` DATETIME(3) NOT NULL,

    INDEX `audit_logs_scope_id_at_idx`(`scope_id`, `at`),
    INDEX `audit_logs_entity_type_entity_id_at_idx`(`entity_type`, `entity_id`, `at`),
    INDEX `audit_logs_actor_id_at_idx`(`actor_id`, `at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
