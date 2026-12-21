-- The site's identity and search settings, films with their first frame, entries kept out of search.
ALTER TABLE "cms_media" ADD COLUMN "poster_id" UUID;
ALTER TABLE "cms_pages" ADD COLUMN "noindex" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "cms_posts" ADD COLUMN "noindex" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "cms_settings"
    ADD COLUMN "dark_logo_id" UUID,
    ADD COLUMN "icon_id" UUID,
    ADD COLUMN "look" JSONB NOT NULL DEFAULT '{}',
    ADD COLUMN "seo" JSONB NOT NULL DEFAULT '{}';

CREATE INDEX "cms_media_poster_id_idx" ON "cms_media"("poster_id");
CREATE INDEX "cms_settings_dark_logo_id_idx" ON "cms_settings"("dark_logo_id");
CREATE INDEX "cms_settings_icon_id_idx" ON "cms_settings"("icon_id");

ALTER TABLE "cms_media" ADD CONSTRAINT "cms_media_poster_id_fkey" FOREIGN KEY ("poster_id") REFERENCES "cms_media"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "cms_settings" ADD CONSTRAINT "cms_settings_dark_logo_id_fkey" FOREIGN KEY ("dark_logo_id") REFERENCES "cms_media"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "cms_settings" ADD CONSTRAINT "cms_settings_icon_id_fkey" FOREIGN KEY ("icon_id") REFERENCES "cms_media"("id") ON DELETE SET NULL ON UPDATE CASCADE;
