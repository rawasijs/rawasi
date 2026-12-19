-- What people search organizations, their roles and teams by, kept by Postgres (rawasi_search_key).
ALTER TABLE "organizations"
    ADD COLUMN "search_text" TEXT GENERATED ALWAYS AS (rawasi_search_key("name")) STORED;
ALTER TABLE "organization_roles"
    ADD COLUMN "search_text" TEXT GENERATED ALWAYS AS (rawasi_search_key("name")) STORED;
ALTER TABLE "teams"
    ADD COLUMN "search_text" TEXT GENERATED ALWAYS AS (rawasi_search_key("name")) STORED;
