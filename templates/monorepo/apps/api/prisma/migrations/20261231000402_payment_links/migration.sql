-- Links people pay from: what is asked of whom, the gateway's pages opened to pay it, what was given
-- back, and the gateway each takes its money through.
CREATE TABLE "payment_links" (
    "search_text" TEXT GENERATED ALWAYS AS (rawasi_search_key("payer_name" || ' ' || "reference" || ' ' || coalesce("payer_phone", '') || ' ' || "description")) STORED,
    "sound_text" TEXT GENERATED ALWAYS AS (rawasi_sound_key("payer_name")) STORED,
    "id" UUID NOT NULL,
    "scope_id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "subject_type" TEXT,
    "subject_id" TEXT,
    "open_of" TEXT,
    "payer_name" TEXT NOT NULL,
    "payer_phone" TEXT,
    "payer_email" TEXT,
    "description" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "pay_by" DATE,
    "paid_at" TIMESTAMPTZ(3),
    "paid_via" TEXT,
    "paid_note" TEXT,
    "provider" TEXT,
    "provider_payment_id" TEXT,
    "provider_reference" JSONB,
    "refunded_amount" INTEGER NOT NULL DEFAULT 0,
    "created_by_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "payment_links_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "payment_link_attempts" (
    "id" UUID NOT NULL,
    "link_id" UUID NOT NULL,
    "provider" TEXT NOT NULL,
    "provider_payment_id" TEXT NOT NULL,
    "reference" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_link_attempts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "payment_link_refunds" (
    "id" UUID NOT NULL,
    "link_id" UUID NOT NULL,
    "amount" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "problem" TEXT,
    "requested_by_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "settled_at" TIMESTAMPTZ(3),

    CONSTRAINT "payment_link_refunds_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "payment_link_gateways" (
    "id" UUID NOT NULL,
    "scope_id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "values" JSONB NOT NULL,
    "secret" TEXT,
    "active_of" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "payment_link_gateways_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "payment_links_reference_key" ON "payment_links"("reference");
CREATE UNIQUE INDEX "payment_links_token_key" ON "payment_links"("token");
CREATE UNIQUE INDEX "payment_links_open_of_key" ON "payment_links"("open_of");
CREATE INDEX "payment_links_scope_id_status_created_at_idx" ON "payment_links"("scope_id", "status", "created_at");
CREATE INDEX "payment_links_scope_id_created_at_idx" ON "payment_links"("scope_id", "created_at");
CREATE INDEX "payment_links_scope_id_subject_type_subject_id_idx" ON "payment_links"("scope_id", "subject_type", "subject_id");
CREATE INDEX "payment_links_created_by_id_idx" ON "payment_links"("created_by_id");
CREATE INDEX "payment_link_attempts_link_id_created_at_idx" ON "payment_link_attempts"("link_id", "created_at");
CREATE UNIQUE INDEX "payment_link_attempts_provider_provider_payment_id_key" ON "payment_link_attempts"("provider", "provider_payment_id");
CREATE INDEX "payment_link_refunds_link_id_created_at_idx" ON "payment_link_refunds"("link_id", "created_at");
CREATE INDEX "payment_link_refunds_requested_by_id_idx" ON "payment_link_refunds"("requested_by_id");
CREATE UNIQUE INDEX "payment_link_gateways_active_of_key" ON "payment_link_gateways"("active_of");
CREATE UNIQUE INDEX "payment_link_gateways_scope_id_provider_key" ON "payment_link_gateways"("scope_id", "provider");

ALTER TABLE "payment_links" ADD CONSTRAINT "payment_links_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "payment_link_attempts" ADD CONSTRAINT "payment_link_attempts_link_id_fkey" FOREIGN KEY ("link_id") REFERENCES "payment_links"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "payment_link_refunds" ADD CONSTRAINT "payment_link_refunds_link_id_fkey" FOREIGN KEY ("link_id") REFERENCES "payment_links"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "payment_link_refunds" ADD CONSTRAINT "payment_link_refunds_requested_by_id_fkey" FOREIGN KEY ("requested_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
