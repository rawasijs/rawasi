-- Who goes back to a record and on which day, a row a record, and its story: what the team wrote
-- on it and what was decided.
CREATE TABLE `follow_ups` (
    `id` CHAR(36) NOT NULL,
    `entity_type` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `entity_id` CHAR(36) NOT NULL,
    `assignee_id` CHAR(36) NULL,
    `due_on` DATE NULL,
    `done_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `follow_ups_assignee_id_done_at_due_on_idx`(`assignee_id`, `done_at`, `due_on`),
    INDEX `follow_ups_done_at_due_on_idx`(`done_at`, `due_on`),
    UNIQUE INDEX `follow_ups_entity_type_entity_id_key`(`entity_type`, `entity_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `follow_up_entries` (
    `id` CHAR(36) NOT NULL,
    `follow_up_id` CHAR(36) NOT NULL,
    `kind` VARCHAR(255) NOT NULL,
    `body` LONGTEXT NULL,
    `person_id` CHAR(36) NULL,
    `day` DATE NULL,
    `author_id` CHAR(36) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `follow_up_entries_follow_up_id_created_at_idx`(`follow_up_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `follow_ups` ADD CONSTRAINT `follow_ups_assignee_id_fkey` FOREIGN KEY (`assignee_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `follow_up_entries` ADD CONSTRAINT `follow_up_entries_follow_up_id_fkey` FOREIGN KEY (`follow_up_id`) REFERENCES `follow_ups`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `follow_up_entries` ADD CONSTRAINT `follow_up_entries_person_id_fkey` FOREIGN KEY (`person_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `follow_up_entries` ADD CONSTRAINT `follow_up_entries_author_id_fkey` FOREIGN KEY (`author_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
