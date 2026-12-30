-- The gateway each payment was made at: asked about there when the gateway was changed since.
ALTER TABLE "subscription_payments" ADD COLUMN     "provider" TEXT;
