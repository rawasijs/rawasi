-- CSV and Excel files being imported into a module: the file, its checked rows, its state.
CREATE TABLE `sheet_imports` (
    `id` CHAR(36) NOT NULL,
    -- rawasi:feature organizations
    `organization_id` CHAR(36) NOT NULL,
    -- rawasi:end organizations
    `resource` VARCHAR(255) COLLATE utf8mb4_bin NOT NULL,
    `file_name` VARCHAR(255) NOT NULL,
    `size` INTEGER NOT NULL,
    `status` VARCHAR(255) NOT NULL,
    `headers` JSON NOT NULL,
    `samples` JSON NOT NULL,
    `mapping` JSON NOT NULL,
    `progress` INTEGER NOT NULL DEFAULT 0,
    `valid_rows` INTEGER NOT NULL DEFAULT 0,
    `invalid_rows` INTEGER NOT NULL DEFAULT 0,
    `error` VARCHAR(255) NULL,
    `created_by_id` CHAR(36) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,
    `finished_at` DATETIME(3) NULL,

    INDEX `sheet_imports_created_by_id_resource_created_at_idx`(`created_by_id`, `resource`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `sheet_import_chunks` (
    `import_id` CHAR(36) NOT NULL,
    `n` INTEGER NOT NULL,
    `bytes` LONGBLOB NOT NULL,

    PRIMARY KEY (`import_id`, `n`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `sheet_import_rows` (
    `import_id` CHAR(36) NOT NULL,
    `line` INTEGER NOT NULL,
    `data` JSON NULL,
    `problems` JSON NULL,
    `cells` JSON NULL,

    PRIMARY KEY (`import_id`, `line`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- rawasi:feature organizations
ALTER TABLE `sheet_imports` ADD CONSTRAINT `sheet_imports_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
-- rawasi:end organizations
ALTER TABLE `sheet_imports` ADD CONSTRAINT `sheet_imports_created_by_id_fkey` FOREIGN KEY (`created_by_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `sheet_import_chunks` ADD CONSTRAINT `sheet_import_chunks_import_id_fkey` FOREIGN KEY (`import_id`) REFERENCES `sheet_imports`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `sheet_import_rows` ADD CONSTRAINT `sheet_import_rows_import_id_fkey` FOREIGN KEY (`import_id`) REFERENCES `sheet_imports`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
