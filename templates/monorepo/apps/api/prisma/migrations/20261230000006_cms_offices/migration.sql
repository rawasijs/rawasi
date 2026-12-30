-- The offices the site lists, each with its place on Google Maps.
ALTER TABLE "cms_settings" ADD COLUMN     "offices" JSONB NOT NULL DEFAULT '[]';
