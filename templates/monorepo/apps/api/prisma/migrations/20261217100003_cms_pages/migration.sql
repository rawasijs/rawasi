-- One table: cms_pages
CREATE TYPE "CmsStatus" AS ENUM ('draft', 'published', 'archived');

CREATE TABLE "cms_pages" (
    "id" UUID NOT NULL,
    "locale" TEXT NOT NULL DEFAULT 'ar',
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT,
    "blocks" JSONB NOT NULL DEFAULT '[]',
    "media_ids" UUID[] DEFAULT ARRAY[]::UUID[],
    "excerpt" TEXT NOT NULL DEFAULT '',
    "search_text" TEXT NOT NULL DEFAULT '',
    "status" "CmsStatus" NOT NULL DEFAULT 'draft',
    "published_at" TIMESTAMPTZ(3),
    "seo_title" TEXT,
    "seo_description" TEXT,
    "cover_id" UUID,
    "translation_of_id" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updated_by_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "cms_pages_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "cms_pages_status_published_at_idx" ON "cms_pages"("status", "published_at");

CREATE INDEX "cms_pages_cover_id_idx" ON "cms_pages"("cover_id");

CREATE INDEX "cms_pages_updated_by_id_idx" ON "cms_pages"("updated_by_id");

CREATE UNIQUE INDEX "cms_pages_locale_slug_key" ON "cms_pages"("locale", "slug");

CREATE UNIQUE INDEX "cms_pages_translation_of_id_locale_key" ON "cms_pages"("translation_of_id", "locale");

ALTER TABLE "cms_pages" ADD CONSTRAINT "cms_pages_cover_id_fkey" FOREIGN KEY ("cover_id") REFERENCES "cms_media"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "cms_pages" ADD CONSTRAINT "cms_pages_translation_of_id_fkey" FOREIGN KEY ("translation_of_id") REFERENCES "cms_pages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "cms_pages" ADD CONSTRAINT "cms_pages_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
