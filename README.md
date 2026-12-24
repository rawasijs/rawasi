<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/logo-dark.svg">
    <img src="brand/logo.svg" alt="Rawasi رواسي" width="320">
  </picture>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/create-rawasi"><img src="https://img.shields.io/npm/v/create-rawasi?color=4F46E5&label=create-rawasi" alt="npm"></a>
  <a href="https://github.com/rawasijs/rawasi/actions/workflows/ci.yml"><img src="https://github.com/rawasijs/rawasi/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-14B8A6" alt="MIT"></a>
</p>

# Rawasi · رواسي

The foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world: a
project starter where sign-in, people, permissions and the account basics already work, generators that write a
feature from its table to its phone screen, and the packages such projects would otherwise each
write on their own.

> رواسي: الجبال الثابتة التي تثبّت الأرض. أساس ثابت لمشاريعك: ابدأ مشروعاً كاملاً بأمر واحد، وولّد
> كل ميزة من جدولها إلى شاشة الجوال.

**Documentation:** [العربية](https://rawasijs.github.io/rawasi/) ·
[English](https://rawasijs.github.io/rawasi/en/)

## Quick start

```bash
npm create rawasi@latest
```

<p align="center"><img src="brand/demo.gif" alt="npm create rawasi@latest: the wizard asks the folder, the name, the apps, the features and the database, then installs" width="684"></p>

It asks where the project goes, its name, which apps (API + web + phone + site, or fewer), which
database (PostgreSQL, MySQL or MariaDB) and where it runs (PostgreSQL inside the project, any of
them in Docker, or your own); then it writes `apps/api/.env` with fresh secrets, and offers to
install the packages, set up the database and start a git repository. Then:

```bash
cd acme
pnpm db:setup        # once (if you skipped it): the database, its tables, the first administrator
pnpm db:demo         # if you like: made-up people and records in Arabic to look at
pnpm dev             # the API, the admin (:5173) and the public site (:5174), together
```

Then a feature, from its table to its screens:

```bash
cd apps/api
pnpm rawasi make:module invoices --fields "number:string amount:money dueDate:date status:enum:draft|paid"
pnpm db:migrate && pnpm -w api:types
pnpm -w rawasi make:page invoices        # its list and each record's page, on the web and the phone
```

## What you get

- **A working project from the first minute** ([`create-rawasi`](packages/create-app)): a NestJS +
  Prisma API, a React web app and an Expo phone app with sign-in, people, roles and permissions,
  invitations by email, password resets by email or SMS, two-step sign-in and signed-in devices,
  Arabic and right to left, tests and CI.
- **A CMS and a public site:** pages and posts written in blocks, published now or scheduled, with
  revisions, previews, a media library, menus and a contact form, managed from the admin and
  served by a server-rendered site in Arabic and English that search engines and link previews
  read.
- **Generators** ([`@rawasi/make`](packages/make)): a whole module (model, migration, layers,
  permissions, unit and e2e tests), its screens in both apps, its list exported to and imported
  from Excel and CSV, background jobs. What they write
  compiles and passes its own tests.
- **Arabic data from the first run** ([`@rawasi/seed`](packages/seed)): the world's countries with
  their nationalities and Saudi Arabia's regions, governorates and cities in the database, and with
  `pnpm db:demo` people, companies, addresses and records of every module you generate, in Arabic
  and belonging to nobody.
- **Saudi business built in:** money in halalas with 15% VAT, ZATCA tax invoices and QR codes,
  Hijri dates, Saudi mobiles and national addresses, Saudi SMS providers, WhatsApp.
- **One contract everywhere:** the same error body, list shape, permission keys
  (`resource:action`) and dates (read in Asia/Riyadh) in every project built on it.
- **PostgreSQL, MySQL or MariaDB:** chosen when the project is made. A table is described once in
  `schema.prisma`, its migration is written in that database's SQL, and the code is the same on each
  ([how](https://rawasijs.github.io/rawasi/en/guides/databases/)).
- **Your ORM too:** no package imports Prisma or TypeORM. Anything that stores data takes a small
  store interface; [`templates/`](templates) has the tables and repositories ready for both, on
  PostgreSQL.

## Packages

Install only what a project needs. Every package is released with the same version number.

**Basics**

- [`@rawasi/shared`](packages/shared): money, dates in Riyadh, Hijri, Arabic text, Saudi mobiles,
  ZATCA QR, permissions, the error and list contracts. Runs everywhere.
- [`@rawasi/arabic`](packages/arabic): a name found in either language («محمد العتيبي» from "Mohammed
  Alotaibi", and back) by the database itself, name parts and their English spelling, lists filtered
  as one types, broken encodings repaired. Runs everywhere.
- [`@rawasi/server`](packages/server): safe outgoing URLs, encrypted secrets, tokens, TOTP, file
  type checks, which visitor a site's server calls for.
- [`@rawasi/seed`](packages/seed): countries, Saudi regions, governorates and cities, and made-up
  Arabic people, companies, addresses, numbers and texts, the same on every run.

**NestJS**

- [`@rawasi/nest-common`](packages/nest-common): app setup, the error filter in Arabic and
  English, validation, pagination, OpenAPI, health, idempotency, logging.
- [`@rawasi/nest-auth`](packages/nest-auth): permission guards, JWT or API keys, refresh token
  rotation, one-time codes.
- [`@rawasi/nest-jobs`](packages/nest-jobs): background jobs and schedules on BullMQ.
- [`@rawasi/nest-approvals`](packages/nest-approvals), [`@rawasi/nest-whatsapp`](packages/nest-whatsapp):
  ready modules for approvals and a WhatsApp inbox.
- [`@rawasi/nest-subscriptions`](packages/nest-subscriptions): subscriptions as a ready module:
  plans, my subscription, payment pages with the card kept, daily renewals and retries, webhooks,
  `@RequiresFeature`.
- [`@rawasi/nest-organizations`](packages/nest-organizations): organizations: each request acts in
  one, members' roles give its permissions, the app's staff keep theirs across all of them, and
  the owner rules.

**Content**

- [`@rawasi/cms`](packages/cms): a site's content rules: blocks, safe inline formatting, Arabic
  slugs, scheduled publishing, SEO tags, menus, sitemaps and RSS.
- [`@rawasi/marketing`](packages/marketing): what adverts bring: the channel a visit came by, consent
  before anything is measured, the platforms' tags in one script, campaign links, and telling Meta,
  TikTok, Snapchat and Google Analytics from the server.

**Business**

- [`@rawasi/payments`](packages/payments): Saudi payment gateways behind one port: HyperPay,
  Moyasar, Tap, PayTabs, Geidea, APS (PayFort), Tabby and Tamara; payment pages, status, refunds
  and verified webhooks.
- [`@rawasi/accounting`](packages/accounting): VAT per line, coupons, payments, aging, double
  entry.
- [`@rawasi/subscriptions`](packages/subscriptions): subscriptions for a SaaS: plans, trials,
  renewals, upgrades for the days left, failed payments tried again, discounts, features and
  limits.
- [`@rawasi/invoicing`](packages/invoicing): Saudi tax invoices: numbering, totals, ZATCA QR,
  bilingual HTML and PDF.
- [`@rawasi/zatca`](packages/zatca): ZATCA e-invoicing phase 2: onboarding with the OTP, signed
  UBL invoices and notes, clearance and reporting, sandbox to production.
- [`@rawasi/approvals`](packages/approvals): multi-step approvals with delegation.
- [`@rawasi/spreadsheets`](packages/spreadsheets): CSV and Excel files in and out, a million rows at
  a time, every cell checked with its line.

**Messages and integrations**

- [`@rawasi/notify`](packages/notify): email, SMS (Unifonic, 4Jawaly, Taqnyat, Msegat), WhatsApp,
  push and in-app, in Arabic and English.
- [`@rawasi/whatsapp`](packages/whatsapp): the WhatsApp Cloud API.
- [`@rawasi/webhooks`](packages/webhooks): signed outgoing webhooks with retries.
- [`@rawasi/ai`](packages/ai), [`@rawasi/mcp`](packages/mcp): AI models and the assistant loop;
  every API route an MCP tool.

**Infrastructure**

- [`@rawasi/audit`](packages/audit), [`@rawasi/events`](packages/events),
  [`@rawasi/cache`](packages/cache), [`@rawasi/settings`](packages/settings),
  [`@rawasi/storage`](packages/storage), [`@rawasi/pdf`](packages/pdf): activity logs, events and
  the outbox, Redis cache and locks, settings and feature flags, file storage, HTML to PDF.

**Frontend**

- [`@rawasi/http`](packages/http): the HTTP client for the browser and React Native.
- [`@rawasi/react-hooks`](packages/react-hooks): list state in the URL, pickers, permission
  gating.

**Tools**

- [`create-rawasi`](packages/create-app), [`@rawasi/make`](packages/make): start a project, then
  generate its features.
- [`@rawasi/sync-rules`](packages/sync-rules): keep project rules in step with a shared kit.
- [`@rawasi/tsconfig`](packages/tsconfig), [`@rawasi/eslint-config`](packages/eslint-config):
  shared presets.

## The contract

Every package and every project built on Rawasi keeps to it:

- **Errors:** `{ statusCode, error, message, errors: [{ code, field?, message }], requestId }`,
  with codes in `SCREAMING_SNAKE_CASE`, never renamed.
- **Lists:** `{ data, meta: { total, page, limit, totalPages } }`, 20 a page; pickers 15, with
  search.
- **Money:** integer halalas, VAT-inclusive at 15%. Never a float.
- **Permissions:** `resource:action`, checked on every route, failing closed.
- **Dates:** instants in UTC, read in Asia/Riyadh; Gregorian calendar and Latin digits in Arabic
  too.

## Contributing

Issues and pull requests are welcome in Arabic or English: see [CONTRIBUTING.md](CONTRIBUTING.md).
Report security problems privately, as [SECURITY.md](SECURITY.md) describes.

## License

[MIT](LICENSE)
