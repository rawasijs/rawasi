-- One table: cms_revisions
CREATE TABLE "cms_revisions" (
    "id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "entry_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "snapshot" JSONB NOT NULL,
    "author_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cms_revisions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "cms_revisions_kind_entry_id_created_at_idx" ON "cms_revisions"("kind", "entry_id", "created_at");

CREATE INDEX "cms_revisions_author_id_idx" ON "cms_revisions"("author_id");

ALTER TABLE "cms_revisions" ADD CONSTRAINT "cms_revisions_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
