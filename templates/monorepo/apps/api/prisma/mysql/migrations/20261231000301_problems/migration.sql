-- What broke, once however often it was met; who is told, and who resolved it.
CREATE TABLE `problems` (
    `id` CHAR(36) NOT NULL,
    `fingerprint` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `source` LONGTEXT NOT NULL,
    `place` VARCHAR(255) NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `message` VARCHAR(500) NOT NULL,
    `stack` LONGTEXT NULL,
    `count` INTEGER NOT NULL DEFAULT 1,
    `request_id` LONGTEXT NULL,
    `first_at` DATETIME(3) NOT NULL,
    `last_at` DATETIME(3) NOT NULL,
    `told_at` DATETIME(3) NULL,
    `resolved_at` DATETIME(3) NULL,
    `resolved_by_id` CHAR(36) NULL,

    UNIQUE INDEX `problems_fingerprint_key`(`fingerprint`),
    INDEX `problems_resolved_at_last_at_idx`(`resolved_at`, `last_at`),
    INDEX `problems_told_at_idx`(`told_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `problems` ADD CONSTRAINT `problems_resolved_by_id_fkey` FOREIGN KEY (`resolved_by_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
