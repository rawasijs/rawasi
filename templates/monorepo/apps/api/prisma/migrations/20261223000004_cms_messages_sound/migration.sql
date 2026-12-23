-- The senders' names as they sound, kept by Postgres (rawasi_sound_key): found in Arabic and in
-- English.
ALTER TABLE "cms_messages"
    ADD COLUMN "sound_text" TEXT GENERATED ALWAYS AS (rawasi_sound_key("name")) STORED;
