-- CreateTable
CREATE TABLE `cms_article_plan` (
    `id` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `mode` LONGTEXT NOT NULL,
    `days` JSON NOT NULL,
    `hour` INTEGER NOT NULL,
    `per_day` INTEGER NOT NULL,
    `language` LONGTEXT NOT NULL,
    `length` LONGTEXT NOT NULL,
    `instructions` LONGTEXT NOT NULL,
    `never` JSON NOT NULL,
    `tags` JSON NOT NULL,
    `page_ids` JSON NOT NULL,
    `category_id` CHAR(36) NULL,
    `category_en_id` CHAR(36) NULL,
    `author_id` CHAR(36) NULL,
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `cms_article_plan_category_id_idx`(`category_id`),
    INDEX `cms_article_plan_category_en_id_idx`(`category_en_id`),
    INDEX `cms_article_plan_author_id_idx`(`author_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cms_article_sources` (
    `id` CHAR(36) NOT NULL,
    `kind` LONGTEXT NOT NULL,
    `name` LONGTEXT NOT NULL,
    `url` LONGTEXT NULL,
    `topics` JSON NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `last_read_at` DATETIME(3) NULL,
    `ideas` INTEGER NULL,
    `problem` LONGTEXT NULL,
    `skipped` JSON NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `cms_article_sources_created_at_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cms_articles` (
    `id` CHAR(36) NOT NULL,
    `status` VARCHAR(255) NOT NULL DEFAULT 'writing',
    `day` DATE NULL,
    `slot` INTEGER NULL,
    `origin` LONGTEXT NULL,
    `source_id` CHAR(36) NULL,
    `idea_key` VARCHAR(255) COLLATE utf8mb4_bin NULL,
    `idea_title` LONGTEXT NULL,
    `idea_url` LONGTEXT NULL,
    `topic` LONGTEXT NULL,
    `note` LONGTEXT NULL,
    `issues` JSON NOT NULL,
    `problem` LONGTEXT NULL,
    `post_id` CHAR(36) NULL,
    `asked_at` DATETIME(3) NOT NULL,
    `asks` INTEGER NOT NULL DEFAULT 1,
    `claimed_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `cms_articles_idea_key_key`(`idea_key`),
    UNIQUE INDEX `cms_articles_post_id_key`(`post_id`),
    INDEX `cms_articles_created_at_idx`(`created_at`),
    INDEX `cms_articles_source_id_idx`(`source_id`),
    UNIQUE INDEX `cms_articles_day_slot_key`(`day`, `slot`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `cms_article_plan` ADD CONSTRAINT `cms_article_plan_category_id_fkey` FOREIGN KEY (`category_id`) REFERENCES `cms_categories`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cms_article_plan` ADD CONSTRAINT `cms_article_plan_category_en_id_fkey` FOREIGN KEY (`category_en_id`) REFERENCES `cms_categories`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cms_article_plan` ADD CONSTRAINT `cms_article_plan_author_id_fkey` FOREIGN KEY (`author_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cms_articles` ADD CONSTRAINT `cms_articles_source_id_fkey` FOREIGN KEY (`source_id`) REFERENCES `cms_article_sources`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cms_articles` ADD CONSTRAINT `cms_articles_post_id_fkey` FOREIGN KEY (`post_id`) REFERENCES `cms_posts`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
