-- One table: cms_settings
CREATE TABLE "cms_settings" (
    "id" TEXT NOT NULL DEFAULT 'site',
    "name" JSONB NOT NULL,
    "tagline" JSONB,
    "description" JSONB,
    "address" JSONB,
    "logo_id" UUID,
    "home_page_id" UUID,
    "email" TEXT,
    "phone" TEXT,
    "whatsapp" TEXT,
    "social" JSONB NOT NULL DEFAULT '{}',
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "cms_settings_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "cms_settings_logo_id_idx" ON "cms_settings"("logo_id");

CREATE INDEX "cms_settings_home_page_id_idx" ON "cms_settings"("home_page_id");

ALTER TABLE "cms_settings" ADD CONSTRAINT "cms_settings_logo_id_fkey" FOREIGN KEY ("logo_id") REFERENCES "cms_media"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "cms_settings" ADD CONSTRAINT "cms_settings_home_page_id_fkey" FOREIGN KEY ("home_page_id") REFERENCES "cms_pages"("id") ON DELETE SET NULL ON UPDATE CASCADE;
