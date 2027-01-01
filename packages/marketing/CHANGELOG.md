# @rawasi/marketing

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
  - @rawasi/webhooks@0.38.0
  - @rawasi/shared@0.38.0

## 0.37.0

### Patch Changes

- Updated dependencies [7ce4c38]
  - @rawasi/webhooks@0.37.0
  - @rawasi/server@0.37.0
  - @rawasi/shared@0.37.0

## 0.36.0

### Patch Changes

- Updated dependencies [6dffddc]
  - @rawasi/server@0.36.0
  - @rawasi/webhooks@0.36.0
  - @rawasi/shared@0.36.0

## 0.35.0

### Minor Changes

- 389ada2: A new package: what adverts bring, measured with the visitor's consent. The channel a visit came by (`channelOf`, from its `utm` words, the platform's click id or the site before it), remembered in the browser only for whoever may be measured (`rememberSource`) and worked out again in the API from what the site's form sent, read without trusting it (`sentSource`, `attributionOf`); consent as `ask`, `notice` or `off` (`mayMeasure`, `consentCookie`); the platforms' tags in one inline script that waits for a yes (`tagsScript`: Google Analytics, Google Ads, Tag Manager, Meta, TikTok, Snapchat, X, LinkedIn, Clarity), each code read out of the platform's whole snippet (`tagCodeIn`), and what happened on a page told to each in its own words (`tellTags`); a campaign's links (`campaignLink`), its one key however its name is written (`campaignKey`) and the name a link carried as people read it (`campaignName`). `@rawasi/marketing/server` tells Meta, TikTok, Snapchat, Google Analytics or a signed webhook of what came of it (`sendConversion`), by the number the browser told it by, so each counts it once.

### Patch Changes

- dbb53c5: A mobile from any country: `normalizePhone` keeps a Saudi one as `normalizeSaudiMobile` does and takes any other written with its code (`+971 50 123 4567`, `00971…`), and `@IsPhone()` checks and stores it so in a DTO. `@rawasi/marketing/server` reads visitors' numbers with it, so a platform is told of a visitor from another country by the right number. `whatsappNumber` gives the `wa.me` number of another country’s number too, not of a Saudi mobile only.
- Updated dependencies [dbb53c5]
- Updated dependencies [ea0e800]
- Updated dependencies [389ada2]
  - @rawasi/shared@0.35.0
  - @rawasi/server@0.35.0
  - @rawasi/webhooks@0.35.0
