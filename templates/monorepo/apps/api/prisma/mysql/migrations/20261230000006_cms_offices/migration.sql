-- AlterTable
ALTER TABLE `cms_settings` ADD COLUMN `offices` JSON NOT NULL;
UPDATE `cms_settings` SET `offices` = '[]';
