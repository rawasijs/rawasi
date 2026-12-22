-- One table: cms_menus
CREATE TABLE `cms_menus` (
    `id` CHAR(36) NOT NULL,
    `key` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `locale` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL DEFAULT 'ar',
    `items` JSON NOT NULL,
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `cms_menus_key_locale_key`(`key`, `locale`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
