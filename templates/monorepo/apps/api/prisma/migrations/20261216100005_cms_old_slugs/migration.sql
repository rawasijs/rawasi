-- One table: cms_old_slugs
CREATE TABLE "cms_old_slugs" (
    "id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "locale" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "page_id" UUID,
    "post_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cms_old_slugs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "cms_old_slugs_page_id_idx" ON "cms_old_slugs"("page_id");

CREATE INDEX "cms_old_slugs_post_id_idx" ON "cms_old_slugs"("post_id");

CREATE UNIQUE INDEX "cms_old_slugs_kind_locale_slug_key" ON "cms_old_slugs"("kind", "locale", "slug");

ALTER TABLE "cms_old_slugs" ADD CONSTRAINT "cms_old_slugs_page_id_fkey" FOREIGN KEY ("page_id") REFERENCES "cms_pages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "cms_old_slugs" ADD CONSTRAINT "cms_old_slugs_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "cms_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
