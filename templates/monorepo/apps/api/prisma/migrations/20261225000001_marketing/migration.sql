-- What adverts bring: what came of the site and from where, who is told of it, the campaigns'
-- pages, the visits by advert and what was spent.
CREATE TABLE "marketing_conversions" (
    "id" UUID NOT NULL,
    "event" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" UUID NOT NULL,
    "reference" TEXT,
    "value" BIGINT,
    "message_id" UUID,
    "page_id" UUID,
    "channel" TEXT,
    "campaign" TEXT NOT NULL DEFAULT '',
    "utm_source" TEXT,
    "utm_medium" TEXT,
    "utm_campaign" TEXT,
    "utm_term" TEXT,
    "utm_content" TEXT,
    "referrer" TEXT,
    "landing_path" TEXT,
    "signals" JSONB,
    "day" DATE NOT NULL,
    "happened_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "marketing_conversions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "marketing_deliveries" (
    "id" UUID NOT NULL,
    "provider" TEXT NOT NULL,
    "conversion_id" UUID NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "sent_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "marketing_deliveries_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "marketing_connections" (
    "provider" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "secret" TEXT,
    "test_code" TEXT,
    "url" TEXT,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "marketing_connections_pkey" PRIMARY KEY ("provider")
);

CREATE TABLE "marketing_pages" (
    "page_id" UUID NOT NULL,
    "campaign" TEXT,
    "audience" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "marketing_pages_pkey" PRIMARY KEY ("page_id")
);

CREATE TABLE "marketing_visits" (
    "day" DATE NOT NULL,
    "page" TEXT NOT NULL DEFAULT '',
    "channel" TEXT NOT NULL,
    "campaign" TEXT NOT NULL DEFAULT '',
    "started" INTEGER NOT NULL DEFAULT 0,
    "visits" INTEGER NOT NULL DEFAULT 0,
    "contacts" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "marketing_visits_pkey" PRIMARY KEY ("day","page","channel","campaign")
);

CREATE TABLE "marketing_spends" (
    "search_text" TEXT GENERATED ALWAYS AS (rawasi_search_key(coalesce("campaign", '') || ' ' || coalesce("note", ''))) STORED,
    "id" UUID NOT NULL,
    "channel" TEXT NOT NULL,
    "campaign" TEXT,
    "starts_on" DATE NOT NULL,
    "ends_on" DATE NOT NULL,
    "amount" BIGINT NOT NULL,
    "clicks" INTEGER,
    "impressions" INTEGER,
    "note" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "marketing_spends_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "marketing_conversions_message_id_key" ON "marketing_conversions"("message_id");

CREATE INDEX "marketing_conversions_entity_id_idx" ON "marketing_conversions"("entity_id");

CREATE INDEX "marketing_conversions_page_id_day_idx" ON "marketing_conversions"("page_id", "day");

CREATE INDEX "marketing_conversions_day_idx" ON "marketing_conversions"("day");

CREATE UNIQUE INDEX "marketing_conversions_event_entity_id_key" ON "marketing_conversions"("event", "entity_id");

CREATE INDEX "marketing_deliveries_created_at_idx" ON "marketing_deliveries"("created_at");

CREATE UNIQUE INDEX "marketing_deliveries_provider_conversion_id_key" ON "marketing_deliveries"("provider", "conversion_id");

CREATE INDEX "marketing_visits_page_day_idx" ON "marketing_visits"("page", "day");

CREATE INDEX "marketing_spends_created_at_idx" ON "marketing_spends"("created_at");

CREATE INDEX "marketing_spends_starts_on_ends_on_idx" ON "marketing_spends"("starts_on", "ends_on");

ALTER TABLE "marketing_conversions" ADD CONSTRAINT "marketing_conversions_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "cms_messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "marketing_conversions" ADD CONSTRAINT "marketing_conversions_page_id_fkey" FOREIGN KEY ("page_id") REFERENCES "cms_pages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "marketing_deliveries" ADD CONSTRAINT "marketing_deliveries_conversion_id_fkey" FOREIGN KEY ("conversion_id") REFERENCES "marketing_conversions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "marketing_pages" ADD CONSTRAINT "marketing_pages_page_id_fkey" FOREIGN KEY ("page_id") REFERENCES "cms_pages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
