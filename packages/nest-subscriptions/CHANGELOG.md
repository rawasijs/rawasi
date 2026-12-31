# @rawasi/nest-subscriptions

## 0.37.0

### Patch Changes

- @rawasi/nest-auth@0.37.0
  - @rawasi/nest-common@0.37.0
  - @rawasi/payments@0.37.0
  - @rawasi/shared@0.37.0
  - @rawasi/subscriptions@0.37.0

## 0.36.0

### Minor Changes

- c2f516e: The payment gateway may be changed while the app runs: each payment keeps the gateway it was made at (`StoredPayment.provider`), and with the new `earlierProviders` option a payment started before the change is asked about there, and its webhook is still taken. A card kept at the earlier gateway is not charged again: that renewal is paid by link, and the next card is kept at the new gateway.
  
  A store that does not keep `provider` works as before. To keep it, add a nullable `provider` text column to `subscription_payments` and read and write it, as the Prisma and TypeORM templates do.

### Patch Changes

- Updated dependencies [3030723]
  - @rawasi/nest-common@0.36.0
  - @rawasi/nest-auth@0.36.0
  - @rawasi/payments@0.36.0
  - @rawasi/shared@0.36.0
  - @rawasi/subscriptions@0.36.0

## 0.35.0

### Patch Changes

- Updated dependencies [dbb53c5]
- Updated dependencies [ea0e800]
  - @rawasi/shared@0.35.0
  - @rawasi/nest-common@0.35.0
  - @rawasi/nest-auth@0.35.0
  - @rawasi/payments@0.35.0
  - @rawasi/subscriptions@0.35.0

## 0.34.0

### Patch Changes

- Updated dependencies [73f426c]
  - @rawasi/shared@0.34.0
  - @rawasi/nest-auth@0.34.0
  - @rawasi/nest-common@0.34.0
  - @rawasi/payments@0.34.0
  - @rawasi/subscriptions@0.34.0

## 0.33.0

### Patch Changes

- Updated dependencies [3ded8b3]
- Updated dependencies [3ded8b3]
  - @rawasi/shared@0.33.0
  - @rawasi/nest-auth@0.33.0
  - @rawasi/nest-common@0.33.0
  - @rawasi/payments@0.33.0
  - @rawasi/subscriptions@0.33.0

## 0.32.1

### Patch Changes

- @rawasi/nest-auth@0.32.1
  - @rawasi/nest-common@0.32.1
  - @rawasi/payments@0.32.1
  - @rawasi/shared@0.32.1
  - @rawasi/subscriptions@0.32.1

## 0.32.0

### Patch Changes

- Updated dependencies [3955517]
  - @rawasi/nest-auth@0.32.0
  - @rawasi/nest-common@0.32.0
  - @rawasi/payments@0.32.0
  - @rawasi/shared@0.32.0
  - @rawasi/subscriptions@0.32.0

## 0.31.0

### Patch Changes

- Updated dependencies [b407afd]
  - @rawasi/shared@0.31.0
  - @rawasi/nest-auth@0.31.0
  - @rawasi/nest-common@0.31.0
  - @rawasi/payments@0.31.0
  - @rawasi/subscriptions@0.31.0

## 0.30.0

### Patch Changes

- Updated dependencies [85167cc]
  - @rawasi/shared@0.30.0
  - @rawasi/nest-auth@0.30.0
  - @rawasi/nest-common@0.30.0
  - @rawasi/payments@0.30.0
  - @rawasi/subscriptions@0.30.0

## 0.29.0

### Patch Changes

- Updated dependencies [ad5c23e]
- Updated dependencies [1e4c12c]
  - @rawasi/shared@0.29.0
  - @rawasi/nest-common@0.29.0
  - @rawasi/nest-auth@0.29.0
  - @rawasi/payments@0.29.0
  - @rawasi/subscriptions@0.29.0

## 0.28.0

### Patch Changes

- @rawasi/nest-auth@0.28.0
  - @rawasi/nest-common@0.28.0
  - @rawasi/payments@0.28.0
  - @rawasi/shared@0.28.0
  - @rawasi/subscriptions@0.28.0

## 0.27.0

### Patch Changes

- @rawasi/nest-auth@0.27.0
  - @rawasi/nest-common@0.27.0
  - @rawasi/payments@0.27.0
  - @rawasi/shared@0.27.0
  - @rawasi/subscriptions@0.27.0

## 0.26.0

### Patch Changes

- 30ad3f9: `rawasi ai:install` / `ai:update [--check]`: what AI coding tools read in a project, each in its
  own format (Claude Code: a marked block in CLAUDE.md and skills in `.claude/skills` for the
  features the project has; AGENTS.md beside each CLAUDE.md; Cursor's `.cursor/rules`; Copilot's
  instructions), from the project's CLAUDE.md files and the guidelines of the @rawasi packages
  installed, at their versions. What the project wrote itself is never touched. create-rawasi asks
  which tools (`--ai`) and writes them once installed; the starter has `pnpm ai:update`.
  
  Each package now ships `ai/guidelines.md`: how it is meant to be used, for an AI coding tool.
- Updated dependencies [30ad3f9]
  - @rawasi/shared@0.26.0
  - @rawasi/nest-common@0.26.0
  - @rawasi/nest-auth@0.26.0
  - @rawasi/payments@0.26.0
  - @rawasi/subscriptions@0.26.0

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
