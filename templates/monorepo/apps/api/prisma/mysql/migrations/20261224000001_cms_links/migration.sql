-- AlterTable
ALTER TABLE `cms_pages` ADD COLUMN `frame` VARCHAR(255) NOT NULL DEFAULT 'site',
    ADD COLUMN `links` JSON NOT NULL;

-- AlterTable
ALTER TABLE `cms_posts` ADD COLUMN `links` JSON NOT NULL;

-- AlterTable
ALTER TABLE `cms_settings` ADD COLUMN `options` JSON NOT NULL;
