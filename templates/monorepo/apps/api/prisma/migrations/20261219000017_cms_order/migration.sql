-- Lists sort these names as Arabic reads (rawasi_ar). Postgres will not change the collation of a
-- column search_text is generated from: search_text goes, and comes back the same, around it.
ALTER TABLE "cms_categories" DROP COLUMN "search_text";
ALTER TABLE "cms_categories" ALTER COLUMN "name" TYPE TEXT COLLATE rawasi_ar;
ALTER TABLE "cms_categories"
    ADD COLUMN "search_text" TEXT GENERATED ALWAYS AS (rawasi_search_key("name")) STORED;
ALTER TABLE "cms_pages" ALTER COLUMN "title" TYPE TEXT COLLATE rawasi_ar;
ALTER TABLE "cms_posts" ALTER COLUMN "title" TYPE TEXT COLLATE rawasi_ar;
