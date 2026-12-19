-- What invoices are searched by (the number and the buyer's name), kept by Postgres
-- (rawasi_search_key).
ALTER TABLE "invoicing_invoices"
    ADD COLUMN "search_text" TEXT GENERATED ALWAYS AS (rawasi_search_key(coalesce("number", '') || ' ' || coalesce("buyer" ->> 'name', ''))) STORED;
