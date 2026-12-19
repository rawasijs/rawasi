-- What the site's media, categories and messages are searched by, kept by Postgres
-- (rawasi_search_key). Pages and posts keep theirs from their blocks (search_text, written by
-- the API).
ALTER TABLE "cms_media"
    ADD COLUMN "search_text" TEXT GENERATED ALWAYS AS (rawasi_search_key("name" || ' ' || "alt")) STORED;
ALTER TABLE "cms_categories"
    ADD COLUMN "search_text" TEXT GENERATED ALWAYS AS (rawasi_search_key("name")) STORED;
ALTER TABLE "cms_messages"
    ADD COLUMN "search_text" TEXT GENERATED ALWAYS AS (rawasi_search_key("name" || ' ' || coalesce("email", '') || ' ' || coalesce("subject", '') || ' ' || "body")) STORED;
