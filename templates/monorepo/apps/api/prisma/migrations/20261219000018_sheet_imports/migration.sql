-- CSV and Excel files being imported into a module: the file, its checked rows, its state.
CREATE TABLE "sheet_imports" (
    "id" UUID NOT NULL,
    -- rawasi:feature organizations
    "organization_id" UUID NOT NULL,
    -- rawasi:end organizations
    "resource" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "headers" JSONB NOT NULL,
    "samples" JSONB NOT NULL,
    "mapping" JSONB NOT NULL DEFAULT '{}',
    "progress" INTEGER NOT NULL DEFAULT 0,
    "valid_rows" INTEGER NOT NULL DEFAULT 0,
    "invalid_rows" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "finished_at" TIMESTAMPTZ(3),

    CONSTRAINT "sheet_imports_pkey" PRIMARY KEY ("id")
);

-- UNLOGGED: what is only passing through (a million rows, for minutes) is not written twice. A
-- database crash empties them, and the import says so instead of saving part of itself.
CREATE UNLOGGED TABLE "sheet_import_chunks" (
    "import_id" UUID NOT NULL,
    "n" INTEGER NOT NULL,
    "bytes" BYTEA NOT NULL,

    CONSTRAINT "sheet_import_chunks_pkey" PRIMARY KEY ("import_id", "n")
);

CREATE UNLOGGED TABLE "sheet_import_rows" (
    "import_id" UUID NOT NULL,
    "line" INTEGER NOT NULL,
    "data" JSONB,
    "problems" JSONB,
    "cells" JSONB,

    CONSTRAINT "sheet_import_rows_pkey" PRIMARY KEY ("import_id", "line")
);

CREATE INDEX "sheet_imports_created_by_id_resource_created_at_idx" ON "sheet_imports"("created_by_id", "resource", "created_at");

-- rawasi:feature organizations
ALTER TABLE "sheet_imports" ADD CONSTRAINT "sheet_imports_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- rawasi:end organizations
ALTER TABLE "sheet_imports" ADD CONSTRAINT "sheet_imports_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "sheet_import_chunks" ADD CONSTRAINT "sheet_import_chunks_import_id_fkey" FOREIGN KEY ("import_id") REFERENCES "sheet_imports"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "sheet_import_rows" ADD CONSTRAINT "sheet_import_rows_import_id_fkey" FOREIGN KEY ("import_id") REFERENCES "sheet_imports"("id") ON DELETE CASCADE ON UPDATE CASCADE;
