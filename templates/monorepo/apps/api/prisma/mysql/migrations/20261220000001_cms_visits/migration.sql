-- How often the public site was visited, a row a day. Nothing about who.
CREATE TABLE `cms_visits` (
    `day` DATE NOT NULL,
    `visits` INTEGER NOT NULL DEFAULT 0,
    `views` INTEGER NOT NULL DEFAULT 0,

    PRIMARY KEY (`day`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
