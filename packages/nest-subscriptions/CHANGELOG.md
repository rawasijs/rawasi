# @rawasi/nest-subscriptions

## 0.25.0

### Patch Changes

- @rawasi/nest-auth@0.25.0
  - @rawasi/nest-common@0.25.0
  - @rawasi/payments@0.25.0
  - @rawasi/shared@0.25.0
  - @rawasi/subscriptions@0.25.0

## 0.24.0

### Patch Changes

- @rawasi/nest-auth@0.24.0
  - @rawasi/nest-common@0.24.0
  - @rawasi/payments@0.24.0
  - @rawasi/shared@0.24.0
  - @rawasi/subscriptions@0.24.0

## 0.23.0

### Patch Changes

- @rawasi/nest-auth@0.23.0
  - @rawasi/nest-common@0.23.0
  - @rawasi/payments@0.23.0
  - @rawasi/shared@0.23.0
  - @rawasi/subscriptions@0.23.0

## 0.22.0

### Patch Changes

- @rawasi/nest-auth@0.22.0
  - @rawasi/nest-common@0.22.0
  - @rawasi/payments@0.22.0
  - @rawasi/shared@0.22.0
  - @rawasi/subscriptions@0.22.0

## 0.21.0

### Patch Changes

- @rawasi/nest-auth@0.21.0
  - @rawasi/nest-common@0.21.0
  - @rawasi/payments@0.21.0
  - @rawasi/shared@0.21.0
  - @rawasi/subscriptions@0.21.0

## 0.20.0

### Patch Changes

- @rawasi/nest-auth@0.20.0
  - @rawasi/nest-common@0.20.0
  - @rawasi/payments@0.20.0
  - @rawasi/shared@0.20.0
  - @rawasi/subscriptions@0.20.0

## 0.19.0

### Minor Changes

- bf51e2d: New package: subscriptions as a ready NestJS module, on `@rawasi/subscriptions` and
  `@rawasi/payments`. Routes for the plans, my subscription (subscribe, change, cancel and resume,
  forget the kept card), my invoices and paying them on the gateway's page (the card kept for
  renewals where the gateway keeps it there), the gateway's webhook, and for the people who run the
  service every subscription and resolving an invoice set aside. `runDue()` once a day renews and
  charges the kept card; a declined charge is tried again after 1, 3 and 7 days and then canceled, one
  the gateway did not take is sent again the next day without counting, and a pending one is asked
  about. Each payment made for an invoice is kept and acted on once, so a payer who opened two pages
  is matched and a second payment is logged to refund. `SubscriptionGuard` with
  `@RequiresSubscription()` and `@RequiresFeature()`; `onInvoicePaid`, `onInvoiceDue` and
  `onStatusChange` hooks; the `SubscriptionStore` port, with its tables in the Prisma and TypeORM
  templates. `subscriberOf(user, request)` is
  given the request too, so subscriptions can belong to the organization a request acts in.

### Patch Changes

- Updated dependencies [b5ebdd1]
- Updated dependencies [3c2cf6a]
- Updated dependencies [2d5849a]
- Updated dependencies [89431ad]
  - @rawasi/shared@0.19.0
  - @rawasi/payments@0.19.0
  - @rawasi/nest-common@0.19.0
  - @rawasi/subscriptions@0.19.0
  - @rawasi/nest-auth@0.19.0
