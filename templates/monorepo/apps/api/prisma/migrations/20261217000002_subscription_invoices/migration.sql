-- One table: subscription_invoices
CREATE TABLE "subscription_invoices" (
    "id" UUID NOT NULL,
    "subscription_id" UUID NOT NULL,
    "subscriber_id" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "lines" JSONB NOT NULL,
    "total" BIGINT NOT NULL,
    "vat" BIGINT NOT NULL,
    "status" TEXT NOT NULL,
    "payment_id" TEXT,
    "payment_reference" JSONB,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "attention" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL,
    "paid_at" TIMESTAMPTZ(3),

    CONSTRAINT "subscription_invoices_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "subscription_invoices_subscription_id_status_created_at_idx" ON "subscription_invoices"("subscription_id", "status", "created_at");
CREATE INDEX "subscription_invoices_subscriber_id_created_at_idx" ON "subscription_invoices"("subscriber_id", "created_at");

ALTER TABLE "subscription_invoices" ADD CONSTRAINT "subscription_invoices_subscription_id_fkey" FOREIGN KEY ("subscription_id") REFERENCES "subscriptions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
