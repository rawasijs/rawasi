-- A message from the site and its follow-up: deleting the message deletes what was planned for it.
ALTER TABLE `follow_ups` ADD COLUMN `message_id` CHAR(36) NULL;

CREATE UNIQUE INDEX `follow_ups_message_id_key` ON `follow_ups`(`message_id`);

ALTER TABLE `follow_ups` ADD CONSTRAINT `follow_ups_message_id_fkey` FOREIGN KEY (`message_id`) REFERENCES `cms_messages`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
