-- What each SMS costs: an Arabic one is 70 characters a message, 67 a part after that.
ALTER TABLE "notification_deliveries" ADD COLUMN "segments" INTEGER;
