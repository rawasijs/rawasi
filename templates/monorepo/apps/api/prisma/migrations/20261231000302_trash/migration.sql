-- What was deleted, as it was, for 30 days.
CREATE TABLE "trash_items" (
    "id" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    -- rawasi:feature organizations
    "organization_id" UUID,
    -- rawasi:end organizations
    "data" JSONB NOT NULL,
    "files" JSONB NOT NULL DEFAULT '[]',
    "deleted_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_by_id" UUID,

    CONSTRAINT "trash_items_pkey" PRIMARY KEY ("id")
);

-- rawasi:feature organizations
CREATE INDEX "trash_items_organization_id_deleted_at_idx" ON "trash_items"("organization_id", "deleted_at");
-- rawasi:end organizations
CREATE INDEX "trash_items_deleted_at_idx" ON "trash_items"("deleted_at");

-- rawasi:feature organizations
ALTER TABLE "trash_items" ADD CONSTRAINT "trash_items_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- rawasi:end organizations
ALTER TABLE "trash_items" ADD CONSTRAINT "trash_items_deleted_by_id_fkey" FOREIGN KEY ("deleted_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
