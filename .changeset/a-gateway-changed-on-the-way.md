---
'@rawasi/nest-subscriptions': minor
---

The payment gateway may be changed while the app runs: each payment keeps the gateway it was made at (`StoredPayment.provider`), and with the new `earlierProviders` option a payment started before the change is asked about there, and its webhook is still taken. A card kept at the earlier gateway is not charged again: that renewal is paid by link, and the next card is kept at the new gateway.

A store that does not keep `provider` works as before. To keep it, add a nullable `provider` text column to `subscription_payments` and read and write it, as the Prisma and TypeORM templates do.
