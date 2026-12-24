-- What each body leads to on the site, what stands around a page, and the site's options.
ALTER TABLE "cms_pages"
    ADD COLUMN "links" JSONB NOT NULL DEFAULT '[]',
    ADD COLUMN "frame" TEXT NOT NULL DEFAULT 'site';
ALTER TABLE "cms_posts" ADD COLUMN "links" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE "cms_settings" ADD COLUMN "options" JSONB NOT NULL DEFAULT '{}';
