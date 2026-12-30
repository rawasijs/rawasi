-- The forms the staff build, their questions in both languages.
CREATE TABLE "cms_forms" (
    "id" UUID NOT NULL,
    "name" TEXT COLLATE rawasi_ar NOT NULL,
    "title" JSONB,
    "fields" JSONB NOT NULL DEFAULT '[]',
    "button" JSONB NOT NULL,
    "thanks" JSONB NOT NULL,
    "notify_emails" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "search_text" TEXT GENERATED ALWAYS AS (rawasi_search_key("name")) STORED,

    CONSTRAINT "cms_forms_pkey" PRIMARY KEY ("id")
);

-- A message keeps the form it answers, and each answer as it was asked.
ALTER TABLE "cms_messages"
    ADD COLUMN "form_id" UUID,
    ADD COLUMN "answers" JSONB NOT NULL DEFAULT '[]';
CREATE INDEX "cms_messages_form_id_created_at_idx" ON "cms_messages"("form_id", "created_at");
ALTER TABLE "cms_messages" ADD CONSTRAINT "cms_messages_form_id_fkey" FOREIGN KEY ("form_id") REFERENCES "cms_forms"("id") ON DELETE SET NULL ON UPDATE CASCADE;
