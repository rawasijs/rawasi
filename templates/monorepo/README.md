# app

Started from `create-rawasi` on the `rawasijs/rawasi` packages: an API, a web app, a phone app
and a public site in one pnpm monorepo. The rules are in `CLAUDE.md` (the root, then each app's
own).

<!-- rawasi:feature accounts -->

Sign-in, people, roles and permissions already work in the API and both apps, with the account
basics: password resets by email or SMS, two-step sign-in and the list of signed-in devices.

<!-- rawasi:end accounts -->
<!-- rawasi:feature organizations -->

Every customer is an organization: its members, roles, teams and invitations by email.

<!-- rawasi:end organizations -->

<!-- rawasi:feature billing -->

Subscriptions too: plans, «my subscription» paid on the payment gateway's page
(`PAYMENT_DRIVER`), renewals charged to the kept card every morning.

<!-- rawasi:end billing -->
<!-- rawasi:feature cms -->

The site's pages and posts are written in the web app («الموقع»).

<!-- rawasi:end cms -->

```
apps/
├── api/       NestJS + Prisma: every rule and every write, /api/v1
├── web/       the web app (React, Vite, Tailwind): the admin, the CMS under «الموقع»
├── mobile/    the phone app (Expo, iOS and Android)
└── site/      the public site (React Router, server-rendered): pages, the blog, contact
packages/
├── api-types/   the API's types, generated from apps/api/openapi.json
├── api-client/  one function per route, the session, the token refresh
├── shared/      what both apps show the same way: dates, statuses, list filters, error messages
├── strings/     every word, in Arabic
└── tokens/      colours, fonts, corners, icons
```

## Start

```bash
pnpm install
pnpm db:setup        # the database (the project's own, Docker's, or yours at DATABASE_URL in
                     # apps/api/.env), its tables and what the app starts with; again any time
# rawasi:feature accounts
pnpm db:demo         # when you want something to look at: made-up people and records in Arabic
# rawasi:end accounts
pnpm dev             # the database, the API (:3000/api/v1, Swagger at /docs), the web app (:5173),
                     # the site (:5174)
pnpm dev:mobile      # Expo: scan with Expo Go on the same Wi-Fi, in a second terminal
pnpm db:stop         # the database, when you are done (its data stays)
```

`pnpm db:setup` writes `apps/api/.env` when there is none (with fresh secrets).

<!-- rawasi:engine postgresql -->

The project's own PostgreSQL (the default) needs no Docker and nothing installed: it comes with
`pnpm install` (`embedded-postgres`), keeps its data in `.data/postgres`, listens on 127.0.0.1 at
the port in `DATABASE_URL`, and runs in the background until `pnpm db:stop` (`pnpm db:start` starts
it; `pnpm dev` does first). Emails and SMS codes print in the API's terminal
(`EMAIL_DRIVER=console`). A project made with Docker has `docker-compose.yml` instead: PostgreSQL
and Mailpit (emails at http://localhost:8025), started the same way.

<!-- rawasi:engine-end postgresql -->
<!-- rawasi:engine mysql|mariadb -->

A project made with Docker has `docker-compose.yml`: the database and Mailpit (emails at
http://localhost:8025), started by `pnpm db:setup`, `pnpm db:start` and `pnpm dev`, and stopped by
`pnpm db:stop`. With a server of your own, `DATABASE_URL` names it, emails and SMS codes print in
the API's terminal, and two things are set on it: in development its user may create databases
(`pnpm db:migrate` tries each new migration on one of its own), and `transaction-isolation` is
`READ-COMMITTED`, as `docker-compose.yml` has it.

<!-- rawasi:engine-end mysql|mariadb -->

Each app alone: `pnpm dev:api`, `pnpm dev:web`, `pnpm dev:site`. The phone app reaches the API on
the computer running Expo, at its address on the network: set `EXPO_PUBLIC_API_URL` only for a
store build.

<!-- rawasi:feature accounts -->

Sign in with `ADMIN_EMAIL` and `ADMIN_PASSWORD` (the seed made that administrator).

<!-- rawasi:end accounts -->

The name people see is `app.name` in
`packages/strings/src/ar.ts` and `en.ts`, `<title>` in `apps/web/index.html` and `expo.name` in
`apps/mobile/app.json` (with the phone app's `bundleIdentifier` and `package`: set yours before the
first store build, they never change after it).

<!-- rawasi:feature cms -->

## The site

Pages and posts are written in blocks in the admin («الموقع»), published now or at a time ahead,
with revisions, previews, a media library, menus, redirects and the contact form's messages. The
public site (`apps/site`) shows them in Arabic at the root and English under `/en`, with the
sitemap, RSS and the tags search engines and WhatsApp previews read. Its design is simple on
purpose: restyle `apps/site/app/components` freely.

<!-- rawasi:end cms -->

<!-- rawasi:feature accounts -->

## Adding a feature

1. **The API:** `cd apps/api && pnpm rawasi make:module invoices --fields "…"` writes the whole
   module (model, migration, layers, permissions, tests, made-up rows in Arabic for `pnpm db:demo`);
   `pnpm db:migrate`, then its rules.
2. **The contract:** `pnpm api:types` (needs the database) writes `apps/api/openapi.json` and the
   types both apps use. `pnpm verify` fails until it is run after a change to a route.
3. **The screens:** `pnpm rawasi make:page invoices --labels-ar "number=رقم الفاتورة, …"` reads
   that document and writes the calls (`packages/api-client`), the form's checks
   (`packages/shared`), the words (`packages/strings`), the web app's list and a page for each record
   (`apps/web/src/features/invoices`, with their routes, menu link and test) and the phone's list and
   form (`apps/mobile/src/app/invoices`, with their hooks, slice, test and a link under «المزيد»).
   The words it was not given stay in English until written; the command lists them.
4. **Then by hand:** the pages are the feature's own from here, the generator never touches them
   again. A new route gets its function in `packages/api-client/src/endpoints.ts`; every word goes
   in `packages/strings`, every colour in `packages/tokens` (the
   project's own: `pnpm brand '#0f766e'`).

<!-- rawasi:end accounts -->

## Checks

```bash
pnpm verify                                # formatting, then every app and package
```

The API's e2e tests use `DATABASE_URL` (or `APP_TEMPLATE_DATABASE_URL`): a database of their own,
emptied before every test file. CI (`.github/workflows/ci.yml`) runs `pnpm verify` on a fresh
database.

<!-- rawasi:feature accounts -->

The web app's browser tests (`pnpm --filter @starter/web e2e`, in Chromium) run against the
running API; CI runs them too, on a database of their own.

<!-- rawasi:end accounts -->

## Features added later

A feature the project was made without comes in later, with the ones it needs:

```bash
pnpm rawasi add accounts             # sign-in, people, staff roles and permissions
pnpm rawasi add organizations        # each customer an organization (accounts come with it)
pnpm rawasi add billing              # subscriptions (organizations come with them)
pnpm rawasi add cms                  # the site's content
```

It makes the starter twice the way this project was made (`"rawasi"` in `package.json`), without
and with the feature, and merges the difference into the project's files, keeping your changes:
lines you and the feature both changed are marked `<<<<<<<` for you. Its migrations run after the
project's own, `apps/api/.env` gets the settings it lacks, then it installs the packages. After it:
`pnpm db:setup`, `pnpm verify`, and `git diff` to review.

## Another database

`pnpm rawasi db use` says which databases the project can move to; `pnpm rawasi db use <database>`
moves it, merged in the same way: the tables, yours too, with one migration that makes them all,
and Docker, CI and production. Commit first. It lists what you wrote by hand for the old one, and
moves no data.

## The @rawasi packages

They come from npm, like every other dependency. To keep them in the repository instead (no
network for them, or a fork of Rawasi), `pnpm rawasi vendor --from ../rawasi` packs them from a
built checkout into `vendor/` and points `pnpm.overrides` at them; `pnpm rawasi vendor --off` goes
back.
