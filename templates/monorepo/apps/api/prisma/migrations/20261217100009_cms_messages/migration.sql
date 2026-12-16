-- One table: cms_messages
CREATE TABLE "cms_messages" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "mobile" TEXT,
    "subject" TEXT,
    "body" TEXT NOT NULL,
    "locale" TEXT NOT NULL DEFAULT 'ar',
    "read_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cms_messages_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "cms_messages_created_at_idx" ON "cms_messages"("created_at");
