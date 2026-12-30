-- The app's AI model set in the admin, what each part of the app spends on it, and its limits.
CREATE TABLE "ai_settings" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "base_url" TEXT,
    "sealed_key" TEXT,
    "key_hint" TEXT,
    "price_input" INTEGER NOT NULL DEFAULT 0,
    "price_output" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ai_settings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ai_usage" (
    "feature" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "requests" INTEGER NOT NULL DEFAULT 0,
    "input_tokens" BIGINT NOT NULL DEFAULT 0,
    "output_tokens" BIGINT NOT NULL DEFAULT 0,
    "cost_micros" BIGINT NOT NULL DEFAULT 0,
    "estimated_micros" BIGINT NOT NULL DEFAULT 0,

    CONSTRAINT "ai_usage_pkey" PRIMARY KEY ("feature","day")
);

CREATE TABLE "ai_limits" (
    "feature" TEXT NOT NULL,
    "monthly_limit" INTEGER,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ai_limits_pkey" PRIMARY KEY ("feature")
);

CREATE TABLE "ai_holds" (
    "id" UUID NOT NULL,
    "feature" TEXT NOT NULL,
    "micros" BIGINT NOT NULL,
    "until_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ai_holds_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ai_usage_day_idx" ON "ai_usage"("day");

CREATE INDEX "ai_holds_until_at_idx" ON "ai_holds"("until_at");
