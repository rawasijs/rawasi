-- One table: cms_categories
CREATE TABLE "cms_categories" (
    "id" UUID NOT NULL,
    "locale" TEXT NOT NULL DEFAULT 'ar',
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "cms_categories_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "cms_categories_locale_slug_key" ON "cms_categories"("locale", "slug");
