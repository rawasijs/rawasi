-- AlterTable
ALTER TABLE `users` ADD COLUMN `denied_permissions` JSON NOT NULL,
    ADD COLUMN `granted_permissions` JSON NOT NULL;
UPDATE `users` SET `denied_permissions` = '[]', `granted_permissions` = '[]';
