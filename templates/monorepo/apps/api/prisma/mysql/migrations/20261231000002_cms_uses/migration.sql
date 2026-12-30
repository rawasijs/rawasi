-- AlterTable
ALTER TABLE `cms_pages` ADD COLUMN `uses` JSON NOT NULL;
UPDATE `cms_pages` SET `uses` = '[]';

-- AlterTable
ALTER TABLE `cms_posts` ADD COLUMN `uses` JSON NOT NULL;
UPDATE `cms_posts` SET `uses` = '[]';
