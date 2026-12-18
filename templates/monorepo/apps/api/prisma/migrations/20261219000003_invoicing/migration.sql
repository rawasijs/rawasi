-- Tax invoices and credit notes, the seller's legal details, the numbering and the ZATCA unit.
CREATE TABLE "invoicing_sellers" (
    "id" TEXT NOT NULL,
    "legal_name" TEXT NOT NULL DEFAULT '',
    "name_en" TEXT,
    "vat_number" TEXT NOT NULL DEFAULT '',
    "cr_number" TEXT NOT NULL DEFAULT '',
    "street" TEXT NOT NULL DEFAULT '',
    "building_number" TEXT NOT NULL DEFAULT '',
    "additional_number" TEXT NOT NULL DEFAULT '',
    "district" TEXT NOT NULL DEFAULT '',
    "city" TEXT NOT NULL DEFAULT '',
    "postal_code" TEXT NOT NULL DEFAULT '',
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "invoicing_sellers_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "invoicing_counters" (
    "seller_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "value" INTEGER NOT NULL,

    CONSTRAINT "invoicing_counters_pkey" PRIMARY KEY ("seller_id","name","period")
);

CREATE TABLE "invoicing_invoices" (
    "id" UUID NOT NULL,
    "seller_id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "number" TEXT,
    "type" TEXT NOT NULL,
    "buyer" JSONB NOT NULL,
    "lines" JSONB NOT NULL,
    "exemptions" JSONB,
    "notes" TEXT,
    "payment_means" TEXT NOT NULL DEFAULT '10',
    "net" INTEGER NOT NULL DEFAULT 0,
    "vat_total" INTEGER NOT NULL DEFAULT 0,
    "grand_total" INTEGER NOT NULL DEFAULT 0,
    "issued_at" TIMESTAMPTZ(3),
    "issued_by_id" TEXT,
    "corrects_id" UUID,
    "correction_reason" TEXT,
    "qr" TEXT,
    "zatca_uuid" UUID,
    "zatca_counter" INTEGER,
    "zatca_hash" TEXT,
    "zatca_xml" TEXT,
    "zatca_status" TEXT NOT NULL DEFAULT 'off',
    "zatca_errors" JSONB,
    "zatca_sent_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "invoicing_invoices_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "zatca_units" (
    "id" TEXT NOT NULL,
    "record" JSONB NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "zatca_units_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "invoicing_invoices_seller_id_created_at_idx" ON "invoicing_invoices"("seller_id", "created_at");

CREATE UNIQUE INDEX "invoicing_invoices_seller_id_number_key" ON "invoicing_invoices"("seller_id", "number");

CREATE UNIQUE INDEX "invoicing_invoices_seller_id_zatca_counter_key" ON "invoicing_invoices"("seller_id", "zatca_counter");

ALTER TABLE "invoicing_invoices" ADD CONSTRAINT "invoicing_invoices_corrects_id_fkey" FOREIGN KEY ("corrects_id") REFERENCES "invoicing_invoices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
