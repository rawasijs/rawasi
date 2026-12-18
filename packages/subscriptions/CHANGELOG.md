# @rawasi/subscriptions

## 0.25.0

### Patch Changes

- @rawasi/shared@0.25.0

## 0.24.0

### Patch Changes

- @rawasi/shared@0.24.0

## 0.23.0

### Patch Changes

- @rawasi/shared@0.23.0

## 0.22.0

### Patch Changes

- @rawasi/shared@0.22.0

## 0.21.0

### Patch Changes

- @rawasi/shared@0.21.0

## 0.20.0

### Patch Changes

- @rawasi/shared@0.20.0

## 0.19.0

### Minor Changes

- 89431ad: New package: subscriptions for a SaaS, pure and in halalas. Plans with monthly and yearly prices
  per unit, trial days, features and limits; `subscribe` (`incomplete` with the first invoice, or
  `trialing`); periods on the anchor's day of the month (the 31st falls back to the month's last
  day); `dueAction` and `renew` with the next period's invoice lines (VAT inside), a waiting change
  applied and a cancelled one ended; `paymentSucceeded` and `paymentFailed` (a failed renewal is
  tried again after 1, 3 and 7 days, then canceled); `changePlan` (a dearer choice starts at once,
  the days left given back on the old one and charged on the new; a cheaper one or another
  interval waits for the period's end); `cancel` and `resume`; discounts per period;
  `paymentDeferred` (a charge the gateway did not take is tried again the next day, counting
  nothing); `hasAccess`, `hasFeature`, `limitOf`; `SubscriptionError` codes.

### Patch Changes

- Updated dependencies [b5ebdd1]
- Updated dependencies [2d5849a]
  - @rawasi/shared@0.19.0
