-- One table: users (a mobile for reset codes, two-step sign-in)
ALTER TABLE "users" ADD COLUMN     "mobile" TEXT,
ADD COLUMN     "totp_enabled_at" TIMESTAMPTZ(3),
ADD COLUMN     "totp_last_step" INTEGER,
ADD COLUMN     "totp_secret" TEXT;

CREATE UNIQUE INDEX "users_mobile_key" ON "users"("mobile");
