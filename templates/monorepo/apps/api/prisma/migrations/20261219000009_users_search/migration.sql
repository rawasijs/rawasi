-- What people search accounts and staff roles by, kept by Postgres (rawasi_search_key).
ALTER TABLE "users"
    ADD COLUMN "search_text" TEXT GENERATED ALWAYS AS (rawasi_search_key("name" || ' ' || "email")) STORED;
ALTER TABLE "roles"
    ADD COLUMN "search_text" TEXT GENERATED ALWAYS AS (rawasi_search_key("name")) STORED;
