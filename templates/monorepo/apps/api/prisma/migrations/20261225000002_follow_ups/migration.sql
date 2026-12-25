-- Who goes back to a record and on which day, a row a record, and its story: what the team wrote
-- on it and what was decided.
CREATE TABLE "follow_ups" (
    "id" UUID NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" UUID NOT NULL,
    "assignee_id" UUID,
    "due_on" DATE,
    "done_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "follow_ups_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "follow_up_entries" (
    "id" UUID NOT NULL,
    "follow_up_id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "body" TEXT,
    "person_id" UUID,
    "day" DATE,
    "author_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "follow_up_entries_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "follow_ups_assignee_id_done_at_due_on_idx" ON "follow_ups"("assignee_id", "done_at", "due_on");

CREATE INDEX "follow_ups_done_at_due_on_idx" ON "follow_ups"("done_at", "due_on");

CREATE UNIQUE INDEX "follow_ups_entity_type_entity_id_key" ON "follow_ups"("entity_type", "entity_id");

CREATE INDEX "follow_up_entries_follow_up_id_created_at_idx" ON "follow_up_entries"("follow_up_id", "created_at");

ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_assignee_id_fkey" FOREIGN KEY ("assignee_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "follow_up_entries" ADD CONSTRAINT "follow_up_entries_follow_up_id_fkey" FOREIGN KEY ("follow_up_id") REFERENCES "follow_ups"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "follow_up_entries" ADD CONSTRAINT "follow_up_entries_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "follow_up_entries" ADD CONSTRAINT "follow_up_entries_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
