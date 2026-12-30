-- Sections kept once and shown on many pages.
CREATE TABLE "cms_shared_sections" (
    "id" UUID NOT NULL,
    "name" TEXT COLLATE rawasi_ar NOT NULL,
    "locale" TEXT NOT NULL DEFAULT 'ar',
    "block" JSONB NOT NULL,
    "media_ids" JSONB NOT NULL DEFAULT '[]',
    "links" JSONB NOT NULL DEFAULT '[]',
    "uses" JSONB NOT NULL DEFAULT '[]',
    "version" INTEGER NOT NULL DEFAULT 1,
    "updated_by_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "search_text" TEXT GENERATED ALWAYS AS (rawasi_search_key("name")) STORED,

    CONSTRAINT "cms_shared_sections_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "cms_shared_sections_updated_by_id_idx" ON "cms_shared_sections"("updated_by_id");
ALTER TABLE "cms_shared_sections" ADD CONSTRAINT "cms_shared_sections_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
