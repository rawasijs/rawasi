-- Lists sort these names as Arabic reads (rawasi_ar). Postgres will not change the collation of a
-- column search_text is generated from: search_text goes, and comes back the same, around it.
ALTER TABLE "organizations" DROP COLUMN "search_text";
ALTER TABLE "organizations" ALTER COLUMN "name" TYPE TEXT COLLATE rawasi_ar;
ALTER TABLE "organizations"
    ADD COLUMN "search_text" TEXT GENERATED ALWAYS AS (rawasi_search_key("name")) STORED;
ALTER TABLE "organization_roles" DROP COLUMN "search_text";
ALTER TABLE "organization_roles" ALTER COLUMN "name" TYPE TEXT COLLATE rawasi_ar;
ALTER TABLE "organization_roles"
    ADD COLUMN "search_text" TEXT GENERATED ALWAYS AS (rawasi_search_key("name")) STORED;
ALTER TABLE "teams" DROP COLUMN "search_text";
ALTER TABLE "teams" ALTER COLUMN "name" TYPE TEXT COLLATE rawasi_ar;
ALTER TABLE "teams"
    ADD COLUMN "search_text" TEXT GENERATED ALWAYS AS (rawasi_search_key("name")) STORED;
