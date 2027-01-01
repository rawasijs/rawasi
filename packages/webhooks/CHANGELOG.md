# @rawasi/webhooks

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
- Updated dependencies [77b14f8]
  - @rawasi/server@0.38.0

## 0.37.0

### Patch Changes

- 7ce4c38: Webhooks: your other systems told of what happens, a new optional feature of the starter (`webhooks`; add it with `pnpm rawasi add webhooks`).
  
  - **In the settings,** the team writes a system's address and picks what it is told of. Each delivery is signed, tried again for 15 hours, and kept a month with how it was answered. A system that fails 20 times in a row is turned off, and whoever added it is told.
  - **What there is to be told of:** payment links paid and refunded, approvals decided, invoices issued, and every generated module's records: `make:module` writes it into new ones. A module of your own joins with `WEBHOOKS`' `kind` and `happened`. Ids and statuses go out, never a person's name, mobile or email.
  - `@rawasi/webhooks` ships its guidelines for AI coding tools, and `rawasi ai:install` writes a `rawasi-webhook` skill.
- @rawasi/server@0.37.0

## 0.36.0

### Patch Changes

- Updated dependencies [6dffddc]
  - @rawasi/server@0.36.0

## 0.35.0

### Patch Changes

- Updated dependencies [389ada2]
  - @rawasi/server@0.35.0

## 0.34.0

### Patch Changes

- @rawasi/server@0.34.0

## 0.33.0

### Patch Changes

- @rawasi/server@0.33.0

## 0.32.1

### Patch Changes

- @rawasi/server@0.32.1

## 0.32.0

### Patch Changes

- @rawasi/server@0.32.0

## 0.31.0

### Patch Changes

- @rawasi/server@0.31.0

## 0.30.0

### Patch Changes

- Updated dependencies [85167cc]
  - @rawasi/server@0.30.0

## 0.29.0

### Patch Changes

- @rawasi/server@0.29.0

## 0.28.0

### Patch Changes

- @rawasi/server@0.28.0

## 0.27.0

### Patch Changes

- @rawasi/server@0.27.0

## 0.26.0

### Patch Changes

- Updated dependencies [30ad3f9]
  - @rawasi/server@0.26.0

## 0.25.0

### Patch Changes

- @rawasi/server@0.25.0

## 0.24.0

### Patch Changes

- @rawasi/server@0.24.0

## 0.23.0

### Patch Changes

- @rawasi/server@0.23.0

## 0.22.0

### Patch Changes

- @rawasi/server@0.22.0

## 0.21.0

### Patch Changes

- @rawasi/server@0.21.0

## 0.20.0

### Patch Changes

- @rawasi/server@0.20.0

## 0.19.0

### Patch Changes

- Updated dependencies [8ac78a6]
  - @rawasi/server@0.19.0

## 0.18.0

### Patch Changes

- @rawasi/server@0.18.0

## 0.17.0

### Patch Changes

- @rawasi/server@0.17.0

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
  - @rawasi/server@0.16.0
