---
title: Packages
description: The Rawasi packages on npm, grouped by use. Install only what your project needs.
---

Each package stands on its own: use it in any project, with or without the starter. They all share
one version number, and each one's details and examples are on its page on GitHub and npm.

```bash
pnpm add @rawasi/shared
```

## Basics

- [`@rawasi/shared`](https://github.com/rawasijs/rawasi/tree/main/packages/shared): money and amounts
  in words, dates in Riyadh, Hijri, working days and official holidays, Arabic text, Saudi mobiles,
  national ID, Iqama and IBAN checks, ZATCA QR codes, permissions, and the error and list contracts.
  Runs everywhere.
- [`@rawasi/arabic`](https://github.com/rawasijs/rawasi/tree/main/packages/arabic): a name the
  database finds in either language («محمد العتيبي» from `Mohammed Alotaibi`, and back) with no search
  engine, a name's parts and its spelling in the other language, lists filtered as one types, a
  keyboard left on the other language, and text whose encoding broke. Runs everywhere.
  [The guide](../../guides/arabic/).
- [`@rawasi/server`](https://github.com/rawasijs/rawasi/tree/main/packages/server): safe outgoing
  URLs, encrypted secrets, tokens, TOTP codes, file type checks, SVG files made safe, and which visitor a site's server
  calls for.
- [`@rawasi/seed`](https://github.com/rawasijs/rawasi/tree/main/packages/seed): the world's countries
  with their nationalities, Saudi Arabia's regions, governorates and cities, and made-up data in
  Arabic: people, companies, addresses, products, numbers and texts, the same on every run, with
  factories for your seed and your tests. [Guide](../../guides/seed/).

## NestJS

- [`@rawasi/nest-common`](https://github.com/rawasijs/rawasi/tree/main/packages/nest-common): app
  setup, the error filter in Arabic and English, validation (Saudi mobiles, IDs and IBANs among it),
  paging, OpenAPI and health.
- [`@rawasi/nest-auth`](https://github.com/rawasijs/rawasi/tree/main/packages/nest-auth): permission
  guards, JWT or API keys, refresh token rotation and one-time codes.
- [`@rawasi/nest-jobs`](https://github.com/rawasijs/rawasi/tree/main/packages/nest-jobs): background
  jobs and schedules on BullMQ.
- [`@rawasi/nest-approvals`](https://github.com/rawasijs/rawasi/tree/main/packages/nest-approvals) and
  [`@rawasi/nest-whatsapp`](https://github.com/rawasijs/rawasi/tree/main/packages/nest-whatsapp):
  ready modules for approvals and a WhatsApp inbox.
- [`@rawasi/nest-subscriptions`](https://github.com/rawasijs/rawasi/tree/main/packages/nest-subscriptions):
  subscriptions as a ready module: plans, my subscription and its invoices, the gateway's page with
  the card kept, daily renewals charged to the kept card, failed charges tried again then canceled,
  the gateway's webhook, and `@RequiresFeature` for what each plan opens.
- [`@rawasi/nest-organizations`](https://github.com/rawasijs/rawasi/tree/main/packages/nest-organizations):
  organizations: every request acts in one (`x-organization-id`), its members' roles give its
  permissions, the app's own staff keep theirs across all of them, and the owner rules in one place:
  always one owner, only owners touch owners, nobody changes their own role, the plan's member limit.

## Content

- [`@rawasi/cms`](https://github.com/rawasijs/rawasi/tree/main/packages/cms): the site's content
  rules, the same in the API, the admin and the site: blocks and their checks, safe inline
  formatting, Arabic slugs, scheduled publishing, SEO and link-preview tags, menus, the sitemap
  and RSS. [The guide](../../guides/cms/).
- [`@rawasi/marketing`](https://github.com/rawasijs/rawasi/tree/main/packages/marketing): what adverts
  bring, with the visitor's consent: the channel they came by, consent before anything is measured,
  the platforms' tags in one script, a campaign's links, and telling Meta, TikTok, Snapchat and
  Google Analytics from the server. [The guide](../../guides/marketing/).

## Business

- [`@rawasi/payments`](https://github.com/rawasijs/rawasi/tree/main/packages/payments): Saudi
  payment gateways behind one port: HyperPay, Moyasar, Tap, PayTabs, Geidea, APS (PayFort), Tabby
  and Tamara. Payment pages, status, refunds, and webhooks verified before anything is believed.
  [The guide](../../guides/payments/).
- [`@rawasi/accounting`](https://github.com/rawasijs/rawasi/tree/main/packages/accounting): VAT per
  line, coupons, payments, aging and double entry.
- [`@rawasi/invoicing`](https://github.com/rawasijs/rawasi/tree/main/packages/invoicing): Saudi tax
  invoices: numbering, totals, ZATCA QR codes, bilingual HTML and PDF.
- [`@rawasi/zatca`](https://github.com/rawasijs/rawasi/tree/main/packages/zatca): ZATCA
  e-invoicing phase 2: onboarding with the OTP, signed invoices and notes, clearance and reporting,
  sandbox to production.
- [`@rawasi/subscriptions`](https://github.com/rawasijs/rawasi/tree/main/packages/subscriptions):
  subscriptions for a SaaS: plans with monthly and yearly prices, trials, renewals, upgrades
  charged for the days left, failed payments tried again, discounts, features and limits.
- [`@rawasi/approvals`](https://github.com/rawasijs/rawasi/tree/main/packages/approvals): multi-step
  approvals with delegation.
- [`@rawasi/spreadsheets`](https://github.com/rawasijs/rawasi/tree/main/packages/spreadsheets): CSV
  and Excel files read and written row by row (a million of them), columns matched by name, every
  cell checked with its line.

## Messages and integrations

- [`@rawasi/notify`](https://github.com/rawasijs/rawasi/tree/main/packages/notify): email, SMS
  (Unifonic, 4Jawaly, Taqnyat, Msegat), WhatsApp, push and in-app, in Arabic and English.
- [`@rawasi/whatsapp`](https://github.com/rawasijs/rawasi/tree/main/packages/whatsapp): the WhatsApp
  Cloud API.
- [`@rawasi/webhooks`](https://github.com/rawasijs/rawasi/tree/main/packages/webhooks): signed
  outgoing webhooks with retries.
- [`@rawasi/ai`](https://github.com/rawasijs/rawasi/tree/main/packages/ai) and
  [`@rawasi/mcp`](https://github.com/rawasijs/rawasi/tree/main/packages/mcp): AI models and the
  assistant loop; every API route an MCP tool.

## Infrastructure

- [`@rawasi/audit`](https://github.com/rawasijs/rawasi/tree/main/packages/audit): activity logs with
  field diffs and secrets redacted.
- [`@rawasi/events`](https://github.com/rawasijs/rawasi/tree/main/packages/events): events and the
  transactional outbox.
- [`@rawasi/cache`](https://github.com/rawasijs/rawasi/tree/main/packages/cache): Redis cache and
  locks.
- [`@rawasi/settings`](https://github.com/rawasijs/rawasi/tree/main/packages/settings): settings and
  feature flags.
- [`@rawasi/storage`](https://github.com/rawasijs/rawasi/tree/main/packages/storage): file storage on
  disk or S3.
- [`@rawasi/pdf`](https://github.com/rawasijs/rawasi/tree/main/packages/pdf): HTML to PDF.

## Frontend

- [`@rawasi/http`](https://github.com/rawasijs/rawasi/tree/main/packages/http): the HTTP client for
  the browser and React Native.
- [`@rawasi/react-hooks`](https://github.com/rawasijs/rawasi/tree/main/packages/react-hooks): list
  state in the URL, pickers, and hiding what a person may not do.

## Tools

- [`create-rawasi`](https://github.com/rawasijs/rawasi/tree/main/packages/create-app) and
  [`@rawasi/make`](https://github.com/rawasijs/rawasi/tree/main/packages/make): start a project, then
  generate its features.
- [`@rawasi/sync-rules`](https://github.com/rawasijs/rawasi/tree/main/packages/sync-rules): keep
  project rules in step with a shared repository.
- [`@rawasi/tsconfig`](https://github.com/rawasijs/rawasi/tree/main/packages/tsconfig) and
  [`@rawasi/eslint-config`](https://github.com/rawasijs/rawasi/tree/main/packages/eslint-config):
  shared TypeScript and ESLint presets.
