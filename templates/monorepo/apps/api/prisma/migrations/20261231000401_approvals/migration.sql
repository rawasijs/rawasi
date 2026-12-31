-- Requests that need others to agree: the kinds of them with their path, each request, whom it
-- waits for, and who stands in for whom.
CREATE TABLE "approval_types" (
    "id" UUID NOT NULL,
    "scope_id" TEXT NOT NULL,
    "kind" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "asks_amount" BOOLEAN NOT NULL DEFAULT false,
    "steps" JSONB NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "approval_types_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "approval_requests" (
    "id" UUID NOT NULL,
    "scope_id" TEXT NOT NULL,
    "type_id" UUID,
    "type_name" TEXT NOT NULL,
    "subject_type" TEXT,
    "subject_id" TEXT,
    "title" TEXT NOT NULL,
    "details" TEXT,
    "amount" BIGINT,
    "requester_id" UUID,
    "steps" JSONB NOT NULL,
    "current_step" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "decisions" JSONB NOT NULL DEFAULT '[]',
    "version" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL,
    "closed_at" TIMESTAMPTZ(3),

    CONSTRAINT "approval_requests_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "approval_turns" (
    "request_id" UUID NOT NULL,
    "key" TEXT NOT NULL,

    CONSTRAINT "approval_turns_pkey" PRIMARY KEY ("request_id","key")
);

CREATE TABLE "approval_delegations" (
    "scope_id" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "delegate_id" UUID NOT NULL,
    "starts_on" DATE NOT NULL,
    "ends_on" DATE NOT NULL,

    CONSTRAINT "approval_delegations_pkey" PRIMARY KEY ("scope_id","user_id")
);
CREATE INDEX "approval_types_scope_id_kind_idx" ON "approval_types"("scope_id", "kind");
CREATE UNIQUE INDEX "approval_types_scope_id_name_key" ON "approval_types"("scope_id", "name");
CREATE INDEX "approval_requests_scope_id_status_created_at_idx" ON "approval_requests"("scope_id", "status", "created_at");
CREATE INDEX "approval_requests_requester_id_created_at_idx" ON "approval_requests"("requester_id", "created_at");
CREATE INDEX "approval_requests_scope_id_subject_type_subject_id_idx" ON "approval_requests"("scope_id", "subject_type", "subject_id");
CREATE INDEX "approval_requests_type_id_idx" ON "approval_requests"("type_id");
CREATE INDEX "approval_turns_key_idx" ON "approval_turns"("key");
CREATE INDEX "approval_delegations_scope_id_delegate_id_idx" ON "approval_delegations"("scope_id", "delegate_id");
ALTER TABLE "approval_requests" ADD CONSTRAINT "approval_requests_type_id_fkey" FOREIGN KEY ("type_id") REFERENCES "approval_types"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "approval_requests" ADD CONSTRAINT "approval_requests_requester_id_fkey" FOREIGN KEY ("requester_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "approval_turns" ADD CONSTRAINT "approval_turns_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "approval_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "approval_delegations" ADD CONSTRAINT "approval_delegations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "approval_delegations" ADD CONSTRAINT "approval_delegations_delegate_id_fkey" FOREIGN KEY ("delegate_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
