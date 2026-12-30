-- The programs that work for people from outside: the apps that ask (OAuth), what each person let in
-- or made a key for, their tokens (hashes only), and what each program asked of the API.
CREATE TABLE "connections" (
    "id" UUID NOT NULL,
    "scope_id" TEXT NOT NULL,
    "held_by" TEXT NOT NULL,
    "user_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "client_id" UUID,
    "permissions" JSONB NOT NULL DEFAULT '[]',
    "hint" TEXT,
    "expires_at" TIMESTAMPTZ(3),
    "last_used_at" TIMESTAMPTZ(3),
    "revoked_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "connections_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "connection_tokens" (
    "id" UUID NOT NULL,
    "connection_id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(3),
    "used_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "connection_tokens_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "connection_calls" (
    "id" UUID NOT NULL,
    "connection_id" UUID NOT NULL,
    "scope_id" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "record_id" UUID,
    "status" INTEGER NOT NULL,
    "ms" INTEGER NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "connection_calls_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "oauth_clients" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "redirect_uris" JSONB NOT NULL DEFAULT '[]',
    "secret_hash" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "oauth_clients_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "oauth_codes" (
    "id" UUID NOT NULL,
    "code_hash" TEXT NOT NULL,
    "client_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "scope_id" TEXT NOT NULL,
    "held_by" TEXT NOT NULL,
    "permissions" JSONB NOT NULL DEFAULT '[]',
    "redirect_uri" TEXT NOT NULL,
    "code_challenge" TEXT,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "used_at" TIMESTAMPTZ(3),
    "connection_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "oauth_codes_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "connections_scope_id_created_at_idx" ON "connections"("scope_id", "created_at");

CREATE INDEX "connections_user_id_idx" ON "connections"("user_id");

CREATE INDEX "connections_client_id_idx" ON "connections"("client_id");

CREATE UNIQUE INDEX "connection_tokens_token_hash_key" ON "connection_tokens"("token_hash");

CREATE INDEX "connection_tokens_connection_id_idx" ON "connection_tokens"("connection_id");

CREATE INDEX "connection_tokens_expires_at_idx" ON "connection_tokens"("expires_at");

CREATE INDEX "connection_calls_scope_id_at_idx" ON "connection_calls"("scope_id", "at");

CREATE INDEX "connection_calls_connection_id_at_idx" ON "connection_calls"("connection_id", "at");

CREATE INDEX "connection_calls_at_idx" ON "connection_calls"("at");

CREATE INDEX "oauth_clients_created_at_idx" ON "oauth_clients"("created_at");

CREATE UNIQUE INDEX "oauth_codes_code_hash_key" ON "oauth_codes"("code_hash");

CREATE INDEX "oauth_codes_client_id_idx" ON "oauth_codes"("client_id");

CREATE INDEX "oauth_codes_user_id_idx" ON "oauth_codes"("user_id");

CREATE INDEX "oauth_codes_connection_id_idx" ON "oauth_codes"("connection_id");

ALTER TABLE "connections" ADD CONSTRAINT "connections_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "connections" ADD CONSTRAINT "connections_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "oauth_clients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "connection_tokens" ADD CONSTRAINT "connection_tokens_connection_id_fkey" FOREIGN KEY ("connection_id") REFERENCES "connections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "connection_calls" ADD CONSTRAINT "connection_calls_connection_id_fkey" FOREIGN KEY ("connection_id") REFERENCES "connections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "oauth_codes" ADD CONSTRAINT "oauth_codes_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "oauth_clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "oauth_codes" ADD CONSTRAINT "oauth_codes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "oauth_codes" ADD CONSTRAINT "oauth_codes_connection_id_fkey" FOREIGN KEY ("connection_id") REFERENCES "connections"("id") ON DELETE SET NULL ON UPDATE CASCADE;

