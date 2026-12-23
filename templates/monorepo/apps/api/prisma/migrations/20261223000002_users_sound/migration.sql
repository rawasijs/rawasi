-- The accounts' names as they sound, kept by Postgres (rawasi_sound_key): found in Arabic and in
-- English.
ALTER TABLE "users"
    ADD COLUMN "sound_text" TEXT GENERATED ALWAYS AS (rawasi_sound_key("name")) STORED;
