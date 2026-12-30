-- The site's chat with its visitors: how it is set, what was asked and answered, and the days' counts.
CREATE TABLE "visitor_chat_settings" (
    "id" TEXT NOT NULL,
    "settings" JSONB NOT NULL DEFAULT '{}',
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "visitor_chat_settings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "visitor_chats" (
    "id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "visitor" TEXT NOT NULL,
    "locale" TEXT NOT NULL DEFAULT 'ar',
    "page" TEXT,
    "title" TEXT NOT NULL,
    "questions" INTEGER NOT NULL DEFAULT 0,
    "handed_over" BOOLEAN NOT NULL DEFAULT false,
    "message_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "visitor_chats_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "visitor_chat_messages" (
    "id" UUID NOT NULL,
    "chat_id" UUID NOT NULL,
    "role" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "search_text" TEXT GENERATED ALWAYS AS (rawasi_search_key("text")) STORED,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "visitor_chat_messages_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "visitor_chat_counts" (
    "day" DATE NOT NULL,
    "who" TEXT NOT NULL,
    "questions" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "visitor_chat_counts_pkey" PRIMARY KEY ("day","who")
);

CREATE INDEX "visitor_chats_last_at_idx" ON "visitor_chats"("last_at");

CREATE INDEX "visitor_chats_message_id_idx" ON "visitor_chats"("message_id");

CREATE INDEX "visitor_chat_messages_chat_id_created_at_idx" ON "visitor_chat_messages"("chat_id", "created_at");

ALTER TABLE "visitor_chats" ADD CONSTRAINT "visitor_chats_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "cms_messages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "visitor_chat_messages" ADD CONSTRAINT "visitor_chat_messages_chat_id_fkey" FOREIGN KEY ("chat_id") REFERENCES "visitor_chats"("id") ON DELETE CASCADE ON UPDATE CASCADE;
