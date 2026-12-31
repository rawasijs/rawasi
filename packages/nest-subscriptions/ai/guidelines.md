The ready subscriptions module on @rawasi/subscriptions and @rawasi/payments.

- `SubscriptionsModule` with the plans, the gateway and a `SubscriptionStore` the project
  implements; the daily `runDue()` renews, charges kept cards and retries.
- Guard a route by the plan: `@RequiresSubscription()` or `@RequiresFeature('exports')` with
  `SubscriptionGuard`.
- Where the gateway may be changed while the app runs, give `earlierProviders` too: a payment is
  asked about at the gateway it was made at (`StoredPayment.provider`), and that gateway's webhooks
  are still taken. Cards kept there are not charged again: those renewals are paid by link.
- The gateway's webhook acts on each payment once; a second payment is logged to refund, never
  credited twice.
- One trial for each subscriber: `subscribe()` after a cancellation makes an invoice, unless it is
  given `trial: true`. The plan is not changed while an invoice is open (409).
- Its error codes (`SUBSCRIPTIONS_ERROR_CODES`) join the project's own.
