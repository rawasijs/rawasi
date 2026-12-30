-- AlterTable
ALTER TABLE `memberships` ADD COLUMN `denied_permissions` JSON NOT NULL,
    ADD COLUMN `granted_permissions` JSON NOT NULL;
UPDATE `memberships` SET `denied_permissions` = '[]', `granted_permissions` = '[]';
