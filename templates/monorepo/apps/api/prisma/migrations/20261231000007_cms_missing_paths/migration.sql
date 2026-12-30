-- The addresses visitors asked for and did not find: how often, nothing about who asked.
CREATE TABLE "cms_missing_paths" (
    "id" UUID NOT NULL,
    "path" TEXT NOT NULL,
    "hits" INTEGER NOT NULL DEFAULT 1,
    "referrer" TEXT,
    "first_seen_at" TIMESTAMPTZ(3) NOT NULL,
    "last_seen_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "cms_missing_paths_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "cms_missing_paths_path_key" ON "cms_missing_paths"("path");
CREATE INDEX "cms_missing_paths_hits_last_seen_at_idx" ON "cms_missing_paths"("hits", "last_seen_at");
CREATE INDEX "cms_missing_paths_last_seen_at_idx" ON "cms_missing_paths"("last_seen_at");
