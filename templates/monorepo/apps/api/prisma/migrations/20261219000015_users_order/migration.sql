-- Lists sort these names as Arabic reads (rawasi_ar). Postgres will not change the collation of a
-- column search_text is generated from: search_text goes, and comes back the same, around it.
ALTER TABLE "users" DROP COLUMN "search_text";
ALTER TABLE "users" ALTER COLUMN "name" TYPE TEXT COLLATE rawasi_ar;
ALTER TABLE "users"
    ADD COLUMN "search_text" TEXT GENERATED ALWAYS AS (rawasi_search_key("name" || ' ' || "email")) STORED;
ALTER TABLE "roles" DROP COLUMN "search_text";
ALTER TABLE "roles" ALTER COLUMN "name" TYPE TEXT COLLATE rawasi_ar;
ALTER TABLE "roles"
    ADD COLUMN "search_text" TEXT GENERATED ALWAYS AS (rawasi_search_key("name")) STORED;
