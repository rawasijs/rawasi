-- The buyers' names as they sound, kept by Postgres (rawasi_sound_key): found in Arabic and in
-- English.
ALTER TABLE "invoicing_invoices"
    ADD COLUMN "sound_text" TEXT GENERATED ALWAYS AS (rawasi_sound_key("buyer" ->> 'name')) STORED;
