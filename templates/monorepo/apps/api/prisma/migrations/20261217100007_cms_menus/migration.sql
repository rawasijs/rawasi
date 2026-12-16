-- One table: cms_menus
CREATE TABLE "cms_menus" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "locale" TEXT NOT NULL DEFAULT 'ar',
    "items" JSONB NOT NULL DEFAULT '[]',
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "cms_menus_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "cms_menus_key_locale_key" ON "cms_menus"("key", "locale");
