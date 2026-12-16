# Rawasi — shared packages

The code every project would otherwise copy: the packages, the starter every new project begins
from, and the generators that write its features. Open source (MIT), published on npm. A change
here reaches every project built on it, so it gets the most care.

## Packages

| Package                  | Runs in     | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ------------------------ | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@rawasi/shared`         | everywhere  | Pure TS: money in halalas, amounts in words (`amountInWords`, ar/en), formatters, civil time (Asia/Riyadh), Hijri, working days and the Labor Law's official holidays (`saudiHolidays`), Arabic text, Saudi mobiles, national ID/Iqama and IBAN checks, ZATCA QR, sequence numbers, distance, permission keys and `createCan`, common ar/en messages, pagination and error contracts                                                                                                                                                                                                                                                         |
| `@rawasi/server`         | Node        | Safe outgoing URLs (SSRF), `SecretBox` (AES-GCM, key rotation), API-key style tokens and hashes, password hashing (scrypt), TOTP, file type sniffing                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `@rawasi/nest-common`    | Nest        | `AllExceptionsFilter` (messages translated by `Accept-Language`), `AppError`, validation errors with fields, pagination/lookup DTOs, request ids and context, `setupApp`, `buildOpenApi`, env validation, health controller, idempotency interceptor, Redis throttler storage, pino options, `@IsSaudiMobile()` (normalizes to `+966…`), `@IsSaudiId()` and `@IsSaudiIban()`                                                                                                                                                                                                                                                                 |
| `@rawasi/nest-auth`      | Nest        | `@RequirePermissions` (also `x-permissions` in OpenAPI), `@Public`, `@SkipPermissionCheck`, `AuthenticationGuard` (JWT or API key, by ports), fail-closed `PermissionsGuard`, refresh-token rotation with reuse detection, OTP challenges, API key grant rules, `routesWithoutPermission` for tests                                                                                                                                                                                                                                                                                                                                          |
| `@rawasi/audit`          | Node        | Activity/audit entries: field diffs, secrets always redacted, actor and request id from the context, store port                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `@rawasi/notify`         | Node        | Email (Resend, SMTP), SMS (Unifonic, 4Jawaly, Taqnyat, Msegat), WhatsApp Cloud templates, Expo push, in-app; bilingual templates, preferences, masked delivery log                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `@rawasi/events`         | Node        | Typed in-process event bus with isolated handlers; transactional outbox and its relay                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `@rawasi/cache`          | Node        | Redis cache namespaces (TTL required, single-flight, namespace invalidation, fail open) and `RedisLock`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `@rawasi/settings`       | Node        | Typed settings and feature flags: scope → platform → default, secrets sealed, cached, public values                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `@rawasi/spreadsheets`   | Node        | CSV safe for Excel (BOM, no formulas), CSV parser, import row validation with line numbers, XLSX via exceljs                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `@rawasi/mcp`            | Node        | Every permissioned route an MCP tool from the OpenAPI document; calls go over HTTP as the caller; stateless Streamable HTTP handler                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `@rawasi/ai`             | Node        | `AiModel` port with Claude and OpenAI-compatible adapters (fetch, no SDK); the assistant loop: reads run, changes become one proposal a person confirms                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `@rawasi/whatsapp`       | Node        | WhatsApp Cloud API: text, templates, media, choices, read receipts; webhook challenge, signature, normalized messages and statuses; media download from Meta hosts; 24-hour window                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `@rawasi/payments`       | Node        | Payment gateways behind one `PaymentProvider` port, in halalas: a payment page (`redirectUrl`, APS' signed `form`, HyperPay's `widget`), `lookup` (what became of a payment; Tabby captured and Tamara authorised there), refunds, `verifyWebhook` (async: bound by a signature, or confirmed by asking the gateway), `amountMatches`; HyperPay, Moyasar, Tap, PayTabs, Geidea, APS (PayFort), Tabby, Tamara; `PaymentError` codes (`PAYMENT_DETAILS_MISSING`, `PAYMENT_DECLINED`; a refund with no answer is `REFUND_OUTCOME_UNKNOWN` unless the gateway dedupes it)                                                                        |
| `@rawasi/accounting`     | everywhere  | Invoice totals with VAT per line, coupons, payment allocation, invoice status, refunds, aging, double-entry validation and trial balance                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `@rawasi/subscriptions`  | everywhere  | Subscriptions for a SaaS, pure: plans (prices per month/year per unit, trial days, features, limits), `subscribe` (`incomplete` or `trialing`), periods on the anchor day (`periodBoundary`), `dueAction`/`renew` with the invoice lines (VAT inside), `paymentSucceeded`/`paymentFailed` (retries after 1, 3, 7 days, then canceled), `changePlan` (dearer now with `unused`/`remaining` lines, cheaper or another interval at the period end), `cancel`/`resume`, discounts per period, `hasAccess`; `SubscriptionError` codes                                                                                                             |
| `@rawasi/approvals`      | everywhere  | Multi-step approvals: approvers by user/role/permission, required counts, delegation, no self-approval                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `@rawasi/nest-whatsapp`  | Nest        | Ready WhatsApp module: signed webhook, conversations and threads, replies (text inside 24 h, templates outside), `onMessage`/`onStatus` hooks, store port                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `@rawasi/nest-approvals` | Nest        | Ready approvals module: `request()`, inbox by current approvers (delegations included), decide/cancel with versioned retries, history per subject, hooks                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `@rawasi/nest-jobs`      | Nest        | Background jobs and cron schedules on BullMQ: typed `defineJob`, `@HandlesJob` providers, retries with backoff, `PermanentJobError`, dedupe keys, schedules run once across instances (Asia/Riyadh), the enqueuer's request id and actor in the job, `onRun` log hook, inline driver for tests                                                                                                                                                                                                                                                                                                                                               |
| `@rawasi/invoicing`      | Node        | Saudi tax invoices: numbering from a sequence, totals, ZATCA QR as SVG, bilingual printable HTML, PDF                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `@rawasi/zatca`          | Node        | ZATCA e-invoicing phase 2: `ZatcaUnit` (configure, `connect` with the OTP: key, CSR, compliance CSID, six samples, production CSID; `test`; `renew`; sandbox → simulation → production, each opened by a passed test on this code and these legal details; secrets sealed; `ZatcaUnitStore` port), UBL 2.1 invoices and credit/debit notes signed (XAdES) with the nine-tag QR, hashes pinned to ZATCA's SDK, `nextInChain`, `submitDocument` (clear or report, 303 → report), `ZATCA_SUBMIT_RETRY`; VAT categories S/Z/E/O with ZATCA's exemption reasons (`ZATCA_EXEMPTION_REASONS`, the buyer's national ID for education and healthcare) |
| `@rawasi/webhooks`       | Node        | Outgoing webhooks: `t=,v1=` HMAC signatures, retry schedule, pausing, a sender that refuses private addresses, `dispatchDelivery` over a store port                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `@rawasi/storage`        | Node        | `StorageDriver` with local disk, memory and S3 (`/s3`) drivers, signed URLs, `storeUpload` checking size and sniffed type                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `@rawasi/pdf`            | Node        | HTML → PDF with Chromium, scripts off and network blocked; `html` template tag that escapes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `@rawasi/http`           | browser, RN | The frontend client: token, one shared refresh on 401, `Accept-Language`, timeouts, `HttpError` with codes and field errors                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `@rawasi/react-hooks`    | React       | `useListState` (list state in the URL), `useLookup` (15 + search + load more + `includeIds`), `useDebouncedValue`, `PermissionsProvider` / `useCan` / `<Can>`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `create-rawasi`          | CLI         | `create-rawasi <folder> [--name <n>] [--title <t>] [--vendor <platform>]`: a new project from `templates/monorepo` (API, web app, phone app and their packages), its packages under its own scope, the @rawasi versions pinned (or packed into `vendor/`)                                                                                                                                                                                                                                                                                                                                                                                    |
| `@rawasi/make`           | CLI         | `rawasi make:module <resource> --fields "…"`: a whole feature in the starter's shape (model, migration, layers, DTOs, permissions, unit and e2e specs); `rawasi make:page <resource>`: that module's screens in the web and phone apps (list, filter, form, delete, tests), read from `apps/api/openapi.json`; `rawasi make:job <name> --module <m>`: a background job, its handler and schedule; `rawasi remove:module <resource>`: takes one back out with a drop migration; `rawasi vendor [--from <platform>]`: the packages in `vendor/`, no registry token                                                                             |
| `@rawasi/sync-rules`     | CLI         | Copies rules, skills and templates from a kits repository into a project (`.rules-sync.json`), `--check` for CI                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `@rawasi/tsconfig`       | —           | tsconfig presets: base, library, nest, react (Vite), next                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `@rawasi/eslint-config`  | —           | ESLint flat presets: base, nest, react                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |

Layering: `shared` imports nothing; `server` imports nothing internal; the rest import `shared`
and `server` and each other only downward (`nest-auth` → `nest-common` → `shared`).
Persistence always comes in through a port the project implements (a store interface): no
package imports Prisma or TypeORM.

The BullMQ tests need a Redis: `REDIS_URL` (CI starts Redis 7; without it they are skipped).

The PDF tests need a real Chrome: `PDF_CHROMIUM_PATH` (CI sets it; locally the default is
`/opt/pw-browsers/chromium`).

`@rawasi/zatca`'s unit tests are offline; `pnpm --filter @rawasi/zatca sandbox-check` (after a
build) runs the whole path against ZATCA's developer portal, every VAT category included. Run it before releasing a change to how
documents are built or signed, and bump `ZATCA_IMPLEMENTATION_VERSION` with that change.

`@rawasi/payments`' unit tests are offline too; `pnpm --filter @rawasi/payments schema-check` (after
a build) checks every body sent to Tabby, Tamara, Tap and Geidea against the API schemas they
publish, with no unknown field. Run it before releasing a change to what a driver sends.

Published to npm, publicly, under `@rawasi` (the starter's CLI as `create-rawasi`, so
`npm create rawasi` works), from CI with provenance. Nothing needs a registry token to install.

## Templates

`templates/prisma` and `templates/typeorm` (private workspace packages, not published) hold the
tables and repositories for every store port, tested against PostgreSQL. A new store port in a
package gets its table and repository in **both** templates in the same change. Their tests need
`PRISMA_TEMPLATE_DATABASE_URL` and `TYPEORM_TEMPLATE_DATABASE_URL` (empty databases; CI starts
PostgreSQL 16). Never run `prisma db push --force-reset` against anything but a throwaway database.

`templates/monorepo` is the **starter** every new project begins from: a pnpm monorepo with
`apps/api` (NestJS 12 + Prisma: sign-in with refresh rotation bound to signed-in devices, people,
roles and the permission catalog, invitations, password resets by email or SMS, two-step sign-in,
health, OpenAPI, Docker, unit and e2e tests), `apps/web` (React + Vite: sign-in, my account, people
and invitations, roles), `apps/mobile` (Expo: sign-in, a forgotten password, people, my account) and
`packages/` (api-types, api-client, shared, strings, tokens), all under the `@starter/` scope.
`create-rawasi` publishes it and renames the scope to the project's. Its apps and packages are
members of this workspace and are checked like packages: built, typechecked, linted and tested by
`pnpm verify` (the API's e2e tests need `APP_TEMPLATE_DATABASE_URL`; one of them checks
`apps/api/openapi.json` against the code, and `packages/api-types` checks its types against that
file: after changing a route, run
`pnpm --filter @starter/api openapi:export && pnpm --filter @starter/api-types generate`). The web
app's browser tests run against a running API (`pnpm --filter @starter/web e2e`).

`@rawasi/make` generates features into `apps/api`, and their screens into `apps/web`,
`apps/mobile` and `packages/` (at the starter's `rawasi:` marker comments). Its tests generate
modules into a copy of the starter and run their tests, then their pages, and run every app's
typecheck, lint and tests (`MAKE_TEST_DATABASE_URL`), so when the starter's shape changes, the
generator changes with it. When a package changes how a project uses it, update the
starter in the same change; when every project would want a feature, it goes in the starter (or a
package) here, never only in one project. Keep the root's `_gitignore`, `_package.json`
and `_pnpm-workspace.yaml` names: npm drops dotted files from a published package, a real
workspace file there would take the starter's apps out of this workspace, and the CLI renames
them.

## Docs site

`docs/` is the documentation site (Starlight): Arabic at the root, English under `en/`, published on
GitHub Pages by `.github/workflows/docs.yml` (https://rawasijs.github.io/rawasi/). A change to how a
project starts, generates its features or deploys updates its page, in both languages, in the same
change. `pnpm --filter rawasi-docs dev` to look at it.

## The contract (decided — do not drift)

- **Errors:** codes `SCREAMING_SNAKE_CASE`, added and never renamed. Body:
  `{ statusCode, error, message, errors: [{ code, field?, message, meta? }], timestamp, path, requestId }`,
  built only by `AllExceptionsFilter`. Projects extend `BASE_ERROR_CODES` with their own.
- **Lists:** `{ data, meta: { total, page, limit, totalPages } }`; `page` 1-based, `limit` default
  20, max 100; lookups default 15 with `search` and `includeIds`.
- **Money:** integer halalas, VAT-inclusive, 15% (`VAT_RATE_BPS`). Never a float in a calculation.
- **Permissions:** `resource:action`, lowercase, kebab-case resource.
- **Dates:** instants are ISO UTC; people read them in Asia/Riyadh; civil dates are `YYYY-MM-DD`.
  Gregorian calendar and Latin digits in Arabic too.
- **Reference stack for new projects:** Node 24, NestJS 12, Prisma, TypeScript 6. Packages keep
  peer ranges wide enough for the projects still on Nest 11.

## What belongs here

- **Yes:** something identical (or identical after one option) in **three or more** projects.
- **No:** domain logic (bookings, payroll, parts), database schema or ORM code, UI components,
  anything one client needs. A package never imports Prisma or TypeORM: persistence comes in
  through a port (an interface the project implements).
- A new package needs a reason in the PR, and the same layering: `shared` imports nothing;
  others may import `shared`.

## Rules

- Every exported function or class has a test. A bug fix starts with a failing test.
- Each package's `README.md` is its page on npm: a change to how the package is used updates its
  example in the same change. The root `README.md` stays short: what Rawasi is, how to start, and
  a link to each package.
- Tests never depend on the clock or the machine's time zone: pass `now` in.
- Public API changes need a changeset (`pnpm changeset`). Breaking a contract above or an export
  is a **major** version, called out in the changeset.
- No `console.*` (Nest `Logger` in `nest-common`), no `any`, strict TS.
- `pnpm verify` (build, typecheck, lint, format, tests) must pass before any commit.

## Commands

```bash
pnpm install
pnpm verify        # build + typecheck + lint + format:check + test
pnpm test          # all packages
pnpm changeset     # describe a change for the next release
```

Release: pushing to `main` opens a "Version packages" PR from pending changesets; merging it
publishes to npm with provenance (`.github/workflows/release.yml`, the `NPM_TOKEN` secret). Every
push publishes any version not on npm yet (`scripts/publish.mjs`, after `pnpm build`): a package
npm refuses holds back only the packages that need it, and `create-rawasi` waits until every package
its starter names is on npm, so a project it makes always installs. A package named in a pending
changeset waits for its next version.
