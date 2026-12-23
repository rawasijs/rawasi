-- The customers' names as they sound, kept by Postgres (rawasi_sound_key): found in Arabic and in
-- English.
ALTER TABLE "whatsapp_messages"
    ADD COLUMN "sound_text" TEXT GENERATED ALWAYS AS (rawasi_sound_key("contact_name")) STORED;
