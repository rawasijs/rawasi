-- One table: subscriptions
CREATE TABLE "subscriptions" (
    "id" UUID NOT NULL,
    "subscriber_id" TEXT NOT NULL,
    "plan" TEXT NOT NULL,
    "interval" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "anchor" DATE NOT NULL,
    "period_start" DATE NOT NULL,
    "period_end" DATE NOT NULL,
    "trial_end" DATE,
    "cancel_at_period_end" BOOLEAN NOT NULL DEFAULT false,
    "ended_on" DATE,
    "failed_attempts" INTEGER NOT NULL DEFAULT 0,
    "retry_on" DATE,
    "pending_change" JSONB,
    "discount" JSONB,
    "card" JSONB,
    "version" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "subscriptions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "subscriptions_subscriber_id_created_at_idx" ON "subscriptions"("subscriber_id", "created_at");
CREATE INDEX "subscriptions_status_period_end_idx" ON "subscriptions"("status", "period_end");
CREATE INDEX "subscriptions_status_retry_on_idx" ON "subscriptions"("status", "retry_on");
