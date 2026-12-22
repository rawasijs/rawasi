-- One table: team_members
CREATE TABLE `team_members` (
    `team_id` CHAR(36) NOT NULL,
    `membership_id` CHAR(36) NOT NULL,
    `is_lead` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `team_members_membership_id_idx`(`membership_id`),
    PRIMARY KEY (`team_id`, `membership_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `team_members` ADD CONSTRAINT `team_members_team_id_fkey` FOREIGN KEY (`team_id`) REFERENCES `teams`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `team_members` ADD CONSTRAINT `team_members_membership_id_fkey` FOREIGN KEY (`membership_id`) REFERENCES `memberships`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
