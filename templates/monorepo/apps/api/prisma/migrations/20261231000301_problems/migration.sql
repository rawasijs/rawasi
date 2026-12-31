-- What broke, once however often it was met; who is told, and who resolved it.
CREATE TABLE "problems" (
    "id" UUID NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "place" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "stack" TEXT,
    "count" INTEGER NOT NULL DEFAULT 1,
    "request_id" TEXT,
    "first_at" TIMESTAMPTZ(3) NOT NULL,
    "last_at" TIMESTAMPTZ(3) NOT NULL,
    "told_at" TIMESTAMPTZ(3),
    "resolved_at" TIMESTAMPTZ(3),
    "resolved_by_id" UUID,

    CONSTRAINT "problems_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "problems_fingerprint_key" ON "problems"("fingerprint");

CREATE INDEX "problems_resolved_at_last_at_idx" ON "problems"("resolved_at", "last_at");

CREATE INDEX "problems_told_at_idx" ON "problems"("told_at");

ALTER TABLE "problems" ADD CONSTRAINT "problems_resolved_by_id_fkey" FOREIGN KEY ("resolved_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

