-- One table: cms_redirects
CREATE TABLE `cms_redirects` (
    `id` CHAR(36) NOT NULL,
    `from_path` VARCHAR(500) COLLATE utf8mb4_bin NOT NULL,
    `to_path` VARCHAR(2000) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `cms_redirects_from_path_key`(`from_path`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
