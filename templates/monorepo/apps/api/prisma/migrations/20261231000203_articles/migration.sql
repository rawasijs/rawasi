-- The articles the AI model writes for the site: the plan, where ideas come from, and each article with its post.

CREATE TABLE "cms_article_plan" (
    "id" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "days" JSONB NOT NULL DEFAULT '[]',
    "hour" INTEGER NOT NULL,
    "per_day" INTEGER NOT NULL,
    "language" TEXT NOT NULL,
    "length" TEXT NOT NULL,
    "instructions" TEXT NOT NULL,
    "never" JSONB NOT NULL DEFAULT '[]',
    "tags" JSONB NOT NULL DEFAULT '[]',
    "page_ids" JSONB NOT NULL DEFAULT '[]',
    "category_id" UUID,
    "category_en_id" UUID,
    "author_id" UUID,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "cms_article_plan_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cms_article_sources" (
    "id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "url" TEXT,
    "topics" JSONB NOT NULL DEFAULT '[]',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_read_at" TIMESTAMPTZ(3),
    "ideas" INTEGER,
    "problem" TEXT,
    "skipped" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "cms_article_sources_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cms_articles" (
    "id" UUID NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'writing',
    "day" DATE,
    "slot" INTEGER,
    "origin" TEXT,
    "source_id" UUID,
    "idea_key" TEXT,
    "idea_title" TEXT,
    "idea_url" TEXT,
    "topic" TEXT,
    "note" TEXT,
    "issues" JSONB NOT NULL DEFAULT '[]',
    "problem" TEXT,
    "post_id" UUID,
    "asked_at" TIMESTAMPTZ(3) NOT NULL,
    "asks" INTEGER NOT NULL DEFAULT 1,
    "claimed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "cms_articles_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "cms_article_plan_category_id_idx" ON "cms_article_plan"("category_id");

CREATE INDEX "cms_article_plan_category_en_id_idx" ON "cms_article_plan"("category_en_id");

CREATE INDEX "cms_article_plan_author_id_idx" ON "cms_article_plan"("author_id");

CREATE INDEX "cms_article_sources_created_at_idx" ON "cms_article_sources"("created_at");

CREATE UNIQUE INDEX "cms_articles_idea_key_key" ON "cms_articles"("idea_key");

CREATE UNIQUE INDEX "cms_articles_post_id_key" ON "cms_articles"("post_id");

CREATE INDEX "cms_articles_created_at_idx" ON "cms_articles"("created_at");

CREATE INDEX "cms_articles_source_id_idx" ON "cms_articles"("source_id");

CREATE UNIQUE INDEX "cms_articles_day_slot_key" ON "cms_articles"("day", "slot");

ALTER TABLE "cms_article_plan" ADD CONSTRAINT "cms_article_plan_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "cms_categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "cms_article_plan" ADD CONSTRAINT "cms_article_plan_category_en_id_fkey" FOREIGN KEY ("category_en_id") REFERENCES "cms_categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "cms_article_plan" ADD CONSTRAINT "cms_article_plan_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "cms_articles" ADD CONSTRAINT "cms_articles_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "cms_article_sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "cms_articles" ADD CONSTRAINT "cms_articles_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "cms_posts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

