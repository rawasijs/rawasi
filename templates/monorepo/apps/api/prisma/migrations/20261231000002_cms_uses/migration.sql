-- What a body names besides its links and its files (a form): known, so that it is not deleted.
ALTER TABLE "cms_pages" ADD COLUMN "uses" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE "cms_posts" ADD COLUMN "uses" JSONB NOT NULL DEFAULT '[]';
