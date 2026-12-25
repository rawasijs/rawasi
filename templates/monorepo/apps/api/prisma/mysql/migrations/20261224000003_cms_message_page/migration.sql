-- AlterTable
ALTER TABLE `cms_messages` ADD COLUMN `page_id` CHAR(36) NULL;

-- CreateIndex
CREATE INDEX `cms_messages_page_id_created_at_idx` ON `cms_messages`(`page_id`, `created_at`);

-- AddForeignKey
ALTER TABLE `cms_messages` ADD CONSTRAINT `cms_messages_page_id_fkey` FOREIGN KEY (`page_id`) REFERENCES `cms_pages`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
