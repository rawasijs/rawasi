-- Email and text messages set in the admin, in place of the server's own settings.
CREATE TABLE "integration_settings" (
    "service" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "active_of" TEXT,
    "values" JSONB NOT NULL DEFAULT '{}',
    "secret" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "integration_settings_pkey" PRIMARY KEY ("service", "provider")
);

-- One provider at a time for each service.
CREATE UNIQUE INDEX "integration_settings_active_of_key" ON "integration_settings"("active_of");

-- How the last try of what is in use went.
CREATE TABLE "integration_tests" (
    "service" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "result" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "meta" JSONB NOT NULL DEFAULT '{}',
    "tested_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "integration_tests_pkey" PRIMARY KEY ("service")
);
