-- CreateTable
CREATE TABLE `cms_missing_paths` (
    `id` CHAR(36) NOT NULL,
    `path` VARCHAR(300) COLLATE utf8mb4_bin NOT NULL,
    `hits` INTEGER NOT NULL DEFAULT 1,
    `referrer` VARCHAR(500) NULL,
    `first_seen_at` DATETIME(3) NOT NULL,
    `last_seen_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `cms_missing_paths_path_key`(`path`),
    INDEX `cms_missing_paths_hits_last_seen_at_idx`(`hits`, `last_seen_at`),
    INDEX `cms_missing_paths_last_seen_at_idx`(`last_seen_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
