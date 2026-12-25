-- What measures the site's visitors, and how they are asked: on its own, out of the search settings.
ALTER TABLE "cms_settings" ADD COLUMN "tracking" JSONB NOT NULL DEFAULT '{}';
UPDATE "cms_settings"
SET "tracking" = jsonb_build_object('codes', "seo" -> 'analytics'),
    "seo" = "seo" - 'analytics'
WHERE "seo" -> 'analytics' IS NOT NULL;
