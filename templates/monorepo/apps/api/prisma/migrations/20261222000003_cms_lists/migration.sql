-- Lists as JSON: every engine keeps one, only PostgreSQL has text[].
ALTER TABLE "cms_pages"
    ALTER COLUMN "media_ids" DROP DEFAULT,
    ALTER COLUMN "media_ids" TYPE JSONB USING to_jsonb(coalesce("media_ids", '{}')),
    ALTER COLUMN "media_ids" SET DEFAULT '[]',
    ALTER COLUMN "media_ids" SET NOT NULL;
ALTER TABLE "cms_posts"
    ALTER COLUMN "media_ids" DROP DEFAULT,
    ALTER COLUMN "media_ids" TYPE JSONB USING to_jsonb(coalesce("media_ids", '{}')),
    ALTER COLUMN "media_ids" SET DEFAULT '[]',
    ALTER COLUMN "media_ids" SET NOT NULL,
    ALTER COLUMN "tags" DROP DEFAULT,
    ALTER COLUMN "tags" TYPE JSONB USING to_jsonb(coalesce("tags", '{}')),
    ALTER COLUMN "tags" SET DEFAULT '[]',
    ALTER COLUMN "tags" SET NOT NULL;
