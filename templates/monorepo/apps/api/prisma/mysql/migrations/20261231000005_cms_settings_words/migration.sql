-- AlterTable
ALTER TABLE `cms_settings` ADD COLUMN `words` JSON NOT NULL;
UPDATE `cms_settings` SET `words` = '{}';
