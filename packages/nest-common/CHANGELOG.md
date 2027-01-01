# @rawasi/nest-common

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

- @rawasi/shared@0.38.0

## 0.37.0

### Patch Changes

- @rawasi/shared@0.37.0

## 0.36.0

### Minor Changes

- 3030723: Backups that are really tried, and a word when something breaks.
  
  - **Backups** (`deploy/`): every night the database (PostgreSQL, MySQL or MariaDB) and the uploaded files, the last 7 days and 4 weeks kept, and once a week one is restored into a database of its own to know that it works. `pnpm prod:backup`, `pnpm prod:backups` and `pnpm prod:restore <name>`. With `BACKUP_S3_*` in `deploy/.env`, each goes to any S3 too, encrypted with `BACKUP_PASSWORD` (`pnpm prod:init` makes one; a project made before adds it by hand).
  - **Problems** (`modules/problems`, `/platform/problems`, `problems:view` and `update`): unexpected errors of the API, jobs that failed for good, pages of the web app that broke, backups that failed or are late, a disk nearly full. Each is kept once with how often it was met and nothing of what the person sent; the staff are told by email and in the app once, and again when it comes back after «resolved».
  - `setupApp`'s (and `AllExceptionsFilter`'s) `onError` hears of every answer of 500 and above, with the route as declared; a `JobRun` has its `cause`.
  - The notifications a person may turn off offer the staff's own only to those who are sent them.
  - `deploy/Caddyfile.one-domain` no longer keeps the starter's markers in a project.

### Patch Changes

- @rawasi/shared@0.36.0

## 0.35.0

### Minor Changes

- dbb53c5: A mobile from any country: `normalizePhone` keeps a Saudi one as `normalizeSaudiMobile` does and takes any other written with its code (`+971 50 123 4567`, `00971…`), and `@IsPhone()` checks and stores it so in a DTO. `@rawasi/marketing/server` reads visitors' numbers with it, so a platform is told of a visitor from another country by the right number. `whatsappNumber` gives the `wa.me` number of another country’s number too, not of a Saudi mobile only.
- ea0e800: A request no longer fails on what a database cannot keep, or on what no form sends: it is cleaned, or refused with a 400 that names the field.
  
  - `cleanText` takes out U+0000 and half an emoji: PostgreSQL refuses the one in any text and Prisma the other, so a visitor who asked for `/%00` was answered with a 500. `cutText` cuts a text to fit a column or a log without leaving half an emoji at its end, and the delivery log, the conversations' titles and the files' names use it.
  - `cleanInput` answers a body nested more than a hundred levels deep with a 400 instead of running out of stack, and a list's `page` past what a database counts to is refused.
  - `@IsOmittable()`: a field that may be left out, never null. `@IsOptional()` lets null through, and a change then met a column that cannot be empty. `UuidLookupQueryDto` is a picker's query whose `includeIds` are uuids.
  - The generated modules refuse null for what a record must have, and an id that is none in their pickers. In a module made before, write `PartialType(CreateInvoiceDto, { skipNullProperties: false })` in its update DTO, and `UuidLookupQueryDto` in its controller's `lookup`.
  - New projects have a test that asks every route of the API's document such questions, those of the modules added later too.

### Patch Changes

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

- 1e4c12c: Arabic search and input.
  
  - `@rawasi/shared`:
    - `searchKey` and `SEARCH_KEY_SQL` (`rawasi_search_key(text)` for Postgres) are one definition in two places, built from the same character lists (no collation involved). A generated `search_text` column and `contains: searchKey(q)` meet: «احمد» finds «أحمد», «سياره» finds «السيّارة».
    - `cleanText` removes the direction marks and zero-width spaces of pasted text.
    - `latinNumeric` gives Latin digits to a value made of digits.
    - `normalizeArabic` now reads presentation forms (NFKC), the Persian ya and kaf, and invisible marks (removed, not a space). It lower-cases Latin letters only, and treats every character outside its explicit punctuation list as part of a word.
  - `@rawasi/nest-common`: `setupApp({ cleanInput: true })` (`CleanInputPipe`, `cleanInput`) cleans every request's text before validation; passwords and secrets are left as typed.
  - The starter:
    - Searches every list through `search_text`: accounts, organizations, roles, teams, members, invoices, media, categories and messages, and the WhatsApp contact names.
    - Cleans its input.
    - `make:module` gives each module with `string` fields the same search.

### Patch Changes

- Updated dependencies [ad5c23e]
- Updated dependencies [1e4c12c]
  - @rawasi/shared@0.29.0

## 0.28.0

### Patch Changes

- @rawasi/shared@0.28.0

## 0.27.0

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

### Minor Changes

- 2d5849a: Saudi tools that every app ends up writing:
  
  - `amountInWords(halalas, locale)`: an amount in words for invoices, receipts and contracts, in
    Arabic with the number–noun rules («مائة وريال سعودي», «ألفا ريال سعودي», «أحد عشر ريالًا
    سعوديًا، وخمس وعشرون هللةً») or in English. Checked against arqam's reference on about 27,000
    amounts.
  - `normalizeSaudiId`, `isSaudiId(value, kind?)`, `saudiIdKind`: national ID (1…) and Iqama (2…)
    numbers, the check digit checked, Arabic-Indic digits and spaces accepted.
  - `normalizeSaudiIban`, `isSaudiIban`, `formatSaudiIban`: Saudi IBANs, mod 97 checked, printed in
    groups of four.
  - `isWorkingDay`, `addWorkingDays`, `countWorkingDays` (Friday and Saturday off by default, with
    the holidays you give) and `saudiHolidays(year)`: the Labor Law regulations' paid holidays —
    Founding Day, Eid al-Fitr from the day after 29 Ramadan, Eid al-Adha from the day of Arafah (four
    days each, by Umm al-Qura), National Day.
  - nest-common: `@IsSaudiId()` (or `@IsSaudiId('resident')`) and `@IsSaudiIban()`, which normalize
    the value like `@IsSaudiMobile()` and report the rules `isSaudiId` and `isSaudiIban`.

### Patch Changes

- Updated dependencies [b5ebdd1]
- Updated dependencies [2d5849a]
  - @rawasi/shared@0.19.0

## 0.18.0

### Patch Changes

- @rawasi/shared@0.18.0

## 0.17.0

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
