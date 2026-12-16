-- One table: cms_posts
CREATE TABLE "cms_posts" (
    "id" UUID NOT NULL,
    "locale" TEXT NOT NULL DEFAULT 'ar',
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT,
    "blocks" JSONB NOT NULL DEFAULT '[]',
    "media_ids" UUID[] DEFAULT ARRAY[]::UUID[],
    "excerpt" TEXT NOT NULL DEFAULT '',
    "reading_minutes" INTEGER NOT NULL DEFAULT 0,
    "search_text" TEXT NOT NULL DEFAULT '',
    "status" "CmsStatus" NOT NULL DEFAULT 'draft',
    "published_at" TIMESTAMPTZ(3),
    "seo_title" TEXT,
    "seo_description" TEXT,
    "cover_id" UUID,
    "category_id" UUID,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "author_id" UUID,
    "translation_of_id" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updated_by_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "cms_posts_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "cms_posts_status_published_at_idx" ON "cms_posts"("status", "published_at");

CREATE INDEX "cms_posts_category_id_idx" ON "cms_posts"("category_id");

CREATE INDEX "cms_posts_cover_id_idx" ON "cms_posts"("cover_id");

CREATE INDEX "cms_posts_author_id_idx" ON "cms_posts"("author_id");

CREATE INDEX "cms_posts_updated_by_id_idx" ON "cms_posts"("updated_by_id");

CREATE UNIQUE INDEX "cms_posts_locale_slug_key" ON "cms_posts"("locale", "slug");

CREATE UNIQUE INDEX "cms_posts_translation_of_id_locale_key" ON "cms_posts"("translation_of_id", "locale");

ALTER TABLE "cms_posts" ADD CONSTRAINT "cms_posts_cover_id_fkey" FOREIGN KEY ("cover_id") REFERENCES "cms_media"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "cms_posts" ADD CONSTRAINT "cms_posts_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "cms_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "cms_posts" ADD CONSTRAINT "cms_posts_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "cms_posts" ADD CONSTRAINT "cms_posts_translation_of_id_fkey" FOREIGN KEY ("translation_of_id") REFERENCES "cms_posts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "cms_posts" ADD CONSTRAINT "cms_posts_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
