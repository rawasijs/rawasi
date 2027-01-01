# @rawasi/nest-subscriptions

## 0.38.0

### Minor Changes

- 77b14f8: Security fixes, and every dependency brought up to date. Please upgrade.
  
  **Fixed**
  
  - **`rawasi mcp`: `database_query` could do more than read.** With a superuser in `DATABASE_URL` (the project's own PostgreSQL and the Docker one), a read-only transaction still let a query run a program on the computer or read and write its files. It now runs as `rawasi_reader`, a login it makes that only reads the tables, and takes only statements that read. The same on MySQL and MariaDB.
  - **A small `.xlsx` could take the API down.** A file made to swell when unpacked, or with cells in Excel's last column, used gigabytes of memory. It is refused (`SHEET_TOO_LARGE`), and no empty cell is kept for the columns before a far one.
  - **Trials without end.** Cancelling and subscribing again gave a new trial every time. A subscriber has one; `subscribe(…, { trial: true })` gives another.
  - **A large invoice cleared by paying a small one.** Of two plan changes asked for at once, paying the smaller left the subscription active with the larger unpaid. It stays due, and the plan is not changed while an invoice is open (409 `SUBSCRIPTION_NOT_CHANGEABLE`).
  - **MCP tools:** a path parameter of `..` sent the call to another route than the one shown to the person who confirmed it. Refused.
  - **`@rawasi/server`:** 6to4, Teredo and site-local IPv6 addresses are private to `assertSafeUrl`; `SecretBox` opens a value with a whole tag only. **`@rawasi/whatsapp`:** `verifyWebhookSignature` refuses everything while the secret is empty.
  - **In the starter:** a webhook is sent to a new address only by someone who may see all it is told of; a second Yes to the assistant runs nothing again; an API key no longer ends its person's delegation; the words of a page's section shown between dates are out of the site's search and summaries (a page saved before keeps them until it is saved again); large files of the media library go out a piece at a time instead of whole from memory; the counts of visits and missing addresses are limited to 300 a minute for one address; the development database and Mailpit listen on 127.0.0.1 only; the app cannot be framed by another site, with or without `connections`.
  
  **Added**
  
  - **`safeFetch` in `@rawasi/server`**: `fetch` for an address a person gave. The address the connection opens is checked too, so a name that turns private after the check (DNS rebinding) gets nowhere. Webhooks, the AI model's address and conversions go through it (a `fetch` or `http` you pass is used as before).
  - **`addressKey`** counts an IPv6 by its /64: one line has more addresses than any limit. `RedisThrottlerStorage` takes a `fallback`, which counts while Redis is down.
  - **In the starter:** the web app's built page carries a Content-Security-Policy (`apps/web/content-policy.ts`: add there what you load from another address); the rate limits are counted in Redis when there is one, the same for every instance; Caddy says HTTPS only (HSTS), and no other site may frame the public site; the API's and the site's containers run with no capability; Dependabot proposes updates each week.
  
  **Upgrades**
  
  - BullMQ 6 in the starter, with `ioredis` beside it (BullMQ no longer brings its own). `@rawasi/nest-jobs` takes 5 or 6.
  - Nodemailer 11: an address it refuses fails for good, instead of being tried again as if the server were down.
  - NestJS 12.8, Expo 58.1.5, React Router 8.5.5, Vite 8.4.6 and the rest; pnpm 10.34, and GitHub's actions at their current versions. `pnpm audit` finds nothing, in this repository or a new project.

### Patch Changes

- Updated dependencies [77b14f8]
  - @rawasi/nest-common@0.38.0
  - @rawasi/nest-auth@0.38.0
  - @rawasi/payments@0.38.0
  - @rawasi/shared@0.38.0
  - @rawasi/subscriptions@0.38.0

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
