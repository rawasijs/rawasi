-- AlterTable
ALTER TABLE `cms_pages` ADD COLUMN `frame` VARCHAR(255) NOT NULL DEFAULT 'site',
    ADD COLUMN `links` JSON NOT NULL;
UPDATE `cms_pages` SET `links` = '[]';

-- AlterTable
ALTER TABLE `cms_posts` ADD COLUMN `links` JSON NOT NULL;
UPDATE `cms_posts` SET `links` = '[]';

-- AlterTable
ALTER TABLE `cms_settings` ADD COLUMN `options` JSON NOT NULL;
UPDATE `cms_settings` SET `options` = '{}';
