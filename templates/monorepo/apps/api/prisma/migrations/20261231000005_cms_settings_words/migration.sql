-- The words the staff put in place of the site's own.
ALTER TABLE "cms_settings" ADD COLUMN "words" JSONB NOT NULL DEFAULT '{}';
