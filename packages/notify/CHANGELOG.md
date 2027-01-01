# @rawasi/notify

## 0.38.0

### Patch Changes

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
- @rawasi/shared@0.38.0

## 0.37.0

### Patch Changes

- @rawasi/shared@0.37.0

## 0.36.0

### Patch Changes

- @rawasi/shared@0.36.0

## 0.35.0

### Patch Changes

- ea0e800: A request no longer fails on what a database cannot keep, or on what no form sends: it is cleaned, or refused with a 400 that names the field.
  
  - `cleanText` takes out U+0000 and half an emoji: PostgreSQL refuses the one in any text and Prisma the other, so a visitor who asked for `/%00` was answered with a 500. `cutText` cuts a text to fit a column or a log without leaving half an emoji at its end, and the delivery log, the conversations' titles and the files' names use it.
  - `cleanInput` answers a body nested more than a hundred levels deep with a 400 instead of running out of stack, and a list's `page` past what a database counts to is refused.
  - `@IsOmittable()`: a field that may be left out, never null. `@IsOptional()` lets null through, and a change then met a column that cannot be empty. `UuidLookupQueryDto` is a picker's query whose `includeIds` are uuids.
  - The generated modules refuse null for what a record must have, and an id that is none in their pickers. In a module made before, write `PartialType(CreateInvoiceDto, { skipNullProperties: false })` in its update DTO, and `UuidLookupQueryDto` in its controller's `lookup`.
  - New projects have a test that asks every route of the API's document such questions, those of the modules added later too.
- Updated dependencies [dbb53c5]
- Updated dependencies [ea0e800]
  - @rawasi/shared@0.35.0

## 0.34.0

### Patch Changes

- Updated dependencies [73f426c]
  - @rawasi/shared@0.34.0

## 0.33.0

### Patch Changes

- Updated dependencies [3ded8b3]
- Updated dependencies [3ded8b3]
  - @rawasi/shared@0.33.0

## 0.32.1

### Patch Changes

- @rawasi/shared@0.32.1

## 0.32.0

### Patch Changes

- @rawasi/shared@0.32.0

## 0.31.0

### Patch Changes

- Updated dependencies [b407afd]
  - @rawasi/shared@0.31.0

## 0.30.0

### Patch Changes

- Updated dependencies [85167cc]
  - @rawasi/shared@0.30.0

## 0.29.0

### Minor Changes

- ad5c23e: Mixed-direction text and Arabic SMS.
  
  - `@rawasi/shared`: `isolate(value, direction)`, `needsIsolation` and `textDirection`. A value with Latin letters or a leading sign in Arabic («INV-2026-000001», «+966…»), or Arabic in English, is wrapped in FSI … PDI. Links, email addresses, numbers and same-direction words are left alone.
  - `@rawasi/notify`:
    - The Notifier isolates the values it puts into a message (FSI … PDI in text, `<bdi>` in HTML), on by default (`isolateValues: false` turns it off). `renderText` takes the text's direction.
    - `smsLength(text)` gives an SMS's encoding and the messages it costs (UCS-2, 70 then 67, for any Arabic).
    - Each SMS delivery records its `segments`, and `smsMaxSegments` refuses a longer one (`sms_too_long`).
  - The starter:
    - Keeps `segments` in the message log and shows it.
    - Takes `SMS_MAX_SEGMENTS`.

### Patch Changes

- Updated dependencies [ad5c23e]
- Updated dependencies [1e4c12c]
  - @rawasi/shared@0.29.0

## 0.28.0

### Patch Changes

- @rawasi/shared@0.28.0

## 0.27.0

### Minor Changes

- 57d2269: Tax invoices as PDF, and by email:
  
  - `@rawasi/notify`: `attachments` on `notify` (email only), sent by Resend and SMTP.
  - `@rawasi/invoicing`: `title` prints another document (a credit note) in the invoice's layout.
  - `@rawasi/invoicing` and `@rawasi/pdf` ship their AI guidelines.
  
  The starter:
  
  - `GET /invoicing/invoices/:id/pdf` (Arabic and English, the figures it was issued with). It needs
    Chromium, `PDF_CHROMIUM_PATH`, which the API's image now carries with an Arabic font.
  - The `send-tax-invoice` job emails a document with its PDF. It goes at once to the buyer's email
    on the invoice, or to any address with `POST /:id/send`. A standard invoice goes only once ZATCA
    has cleared it.
  - The web app downloads the PDF and sends the invoice.

### Patch Changes

- @rawasi/shared@0.27.0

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

### Patch Changes

- Updated dependencies [b5ebdd1]
- Updated dependencies [2d5849a]
  - @rawasi/shared@0.19.0

## 0.18.0

### Patch Changes

- @rawasi/shared@0.18.0

## 0.17.0

### Minor Changes

- 361dcb6: **New package, `@rawasi/payments`:** payment gateways behind one `PaymentProvider` port, in halalas.
  Each gateway can create a checkout, `lookup` what became of a payment, make refunds and verify its
  webhooks. `amountMatches` checks that a payment was for the amount asked. HyperPay comes first,
  taken from a store where it runs:
  
  - mada, Visa and Mastercard, each with its own entity.
  - The card form is drawn on the project's own page (with its integrity hash).
  - Webhooks are encrypted with AES-256-GCM and believed only with the whole 16-byte tag.
  - The test server's rules are built in.
  - A token HyperPay refuses is `PAYMENT_NOT_CONFIGURED`, never a declined payment.
  - A refund that gets no answer is `REFUND_OUTCOME_UNKNOWN` and is never marked retriable: HyperPay
    has no idempotency key.
  
  **`@rawasi/notify`:** `FourJawalySms`, SMS through 4Jawaly:
  
  - The key pair goes in a Basic header.
  - Refused numbers are read from `error_numbers`, in 4Jawaly's own words.
  - `checkSender()` tests the connection for a settings page. It checks the keys and the sender name
    and sends nothing.

### Patch Changes

- @rawasi/shared@0.17.0

## 0.16.0

### Minor Changes

- First release as Rawasi, public on npm under the MIT license.
  
  **Breaking, for projects that used these packages before:** the packages are `@rawasi/*`; the
  starter's CLI is `create-rawasi` (`npm create rawasi@latest my-app`); the generator's command is
  `rawasi` (`pnpm rawasi make:module …`, `make:page`, `make:job`, `remove:module`, `vendor`), and
  the marker comments it writes at are `// rawasi:…`. Rename the imports, the scripts and the marker
  comments to move a project over.
  
  Installs need no registry token or `.npmrc`: the starter's Dockerfile and CI no longer take one,
  and `rawasi vendor` stays for keeping the packages in a repository instead.

### Patch Changes

- Updated dependencies
  - @rawasi/shared@0.16.0
