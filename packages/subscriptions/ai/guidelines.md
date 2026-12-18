Subscriptions for a SaaS, as pure functions over a subscription's state.

- Plans: prices per month or year per unit, trial days, features, limits (`findPlan`, `priceOf`,
  `hasFeature`, `limitOf`).
- Every change is a function returning the next state and the invoice lines (VAT inside):
  `subscribe`, `dueAction`/`renew`, `paymentSucceeded`, `paymentFailed` (retries after 1, 3, 7 days,
  then canceled), `paymentDeferred`, `changePlan` (dearer now, cheaper at the period end),
  `cancel`/`resume`, `withDiscount`. Never edit the state by hand.
- `hasAccess(subscription, today)` decides what a plan opens; dates are civil (`YYYY-MM-DD`).
- Refusals are `SubscriptionError` with `SUBSCRIPTION_ERROR_CODES`.
