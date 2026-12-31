# create-rawasi

Starts a new Rawasi project: a pnpm monorepo with an API, a web app, a phone app and a public site,
where sign-in, people, roles, permissions and the account basics (invitations, password resets,
two-step sign-in, signed-in devices) already work end to end, and the site's pages and posts are
written in the web app.

```bash
npm create rawasi@latest
```

In a terminal it asks: where the project goes, the name people see, **which apps** (all four, API +
web + phone, API + web + site, API + web, API + phone, or the API alone), **what it starts with**
(everything by default, accounts only, the structure only, or feature by feature: accounts,
organizations, subscriptions, the site's content, countries and Saudi cities, and the rest; a
project without one has none of its module, tables, screens, words or settings; without
organizations it is accounts only, a person's keys their staff role's; the structure only has no
accounts, its routes open; organizations and the site's content need accounts, subscriptions need
organizations, the public site the site's content), **which database** (PostgreSQL by default, MySQL or MariaDB: the tables and their
migrations are written for it, and it is the one in CI and production), **where it runs** (inside
the project, PostgreSQL's default: no Docker and nothing to install; in Docker with Mailpit; or
your own at the address you give), whether to install the
packages, to set up the database now and to start a git repository. It writes `apps/api/.env`
(with accounts, with fresh secrets and the first administrator's password), gives the database a port nothing else
holds, and once the database is set up offers to start the project and open the web app. Then:

```bash
cd acme
pnpm db:setup                            # once: the database, its tables, the first administrator
pnpm db:demo                             # if you like: made-up people and records in Arabic to look at
pnpm dev                                 # the database, the API (:3000/docs), web (:5173) and site (:5174)
pnpm dev:mobile                          # Expo, in a second terminal: a phone on the same Wi-Fi finds the API
pnpm db:stop                             # the project's database, when you are done (its data stays)
```

The project's own PostgreSQL comes with `pnpm install` (the `embedded-postgres` package: about
113 MB once on a Mac, 22 MB on Linux), keeps its data in `.data/postgres` and listens on 127.0.0.1
only. Without a mail catcher, emails and SMS codes print in the API's terminal
(`EMAIL_DRIVER=console`) until SMTP or Resend is set. It needs Node.js 22.12 or newer; when pnpm
is missing it offers to install it.

Every question has an option, for scripts and CI (`--yes` asks nothing):

```bash
npm create rawasi@latest acme -- --apps api,web --title "أكمي" --yes
npm create rawasi@latest acme -- --features accounts --yes
npm create rawasi@latest acme -- --engine mysql --yes
npm create rawasi@latest acme -- --database-url postgresql://postgres:postgres@localhost:5432/acme --yes
```

| Option                 | What                                                                                                                                                                                                                                              |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--apps`               | `all` (default), or some of `api,web,mobile,site`; the API always comes                                                                                                                                                                           |
| `--features`           | `all` (default), `none`, or some of `accounts,organizations,billing,cms,marketing,follow-ups,approvals,payment-links,webhooks,places,audit,attachments,spreadsheets,invoicing,notifications,assistant,visitor-chat,articles,whatsapp,connections` |
| `--ai`                 | the AI coding tools to write rules and skills for: some of `claude,agents,cursor,copilot` (default `claude,agents`), or `none`                                                                                                                    |
| `--engine`             | the database: `postgresql` (default), `mysql` (8.0.21 or newer) or `mariadb` (10.6 or newer)                                                                                                                                                      |
| `--db`                 | where it runs: `embedded` (in the project: PostgreSQL's default), `docker` (with Mailpit: the default for the others) or `local`                                                                                                                  |
| `--database-url <url>` | your own database's address (means `--db local`; a `mysql://` one, `--engine mysql`)                                                                                                                                                              |
| `--name`               | the root package's name (default: the folder's)                                                                                                                                                                                                   |
| `--title`              | the name the apps show                                                                                                                                                                                                                            |
| `--install`            | run `pnpm install`, then Prettier on the code renamed for the project                                                                                                                                                                             |
| `--setup`              | then `pnpm db:setup`: the database, its tables, the first administrator                                                                                                                                                                           |
| `--git`                | start a git repository with a first commit                                                                                                                                                                                                        |
| `--no-env`             | leave `apps/api/.env` unwritten                                                                                                                                                                                                                   |
| `-y`, `--yes`          | ask nothing; `--install`, `--setup` and `--git` on unless `--no-…`                                                                                                                                                                                |
| `--vendor <checkout>`  | the @rawasi packages packed into `vendor/` (below)                                                                                                                                                                                                |

`--name` sets the root package's name (default: the folder's); its scope names the project's own
packages (`acme` → `@acme/api`, `@acme/web`, `@acme/mobile`, `@acme/shared`). `--title` is the
name the apps show. The phone app's slug and store identifier (`sa.acme.app`) come from the name:
change the identifier to yours before the first store build. Without the web app, the phone app
and the site, the packages only they use (`api-client`, `shared`, `strings`, `tokens`) are left
out, and `make:page` writes screens only into the apps the project has.

## What you get

```
apps/api       NestJS 12 + Prisma: rotating refresh tokens bound to signed-in devices (one ended
               from another device stops at once), people, roles and the permission catalog
               (fail-closed on every route), invitations by email, password resets by a code to
               the email or the mobile (SMTP or Resend; Unifonic, 4Jawaly, Taqnyat or Msegat),
               two-step sign-in (TOTP, sealed secrets, recovery codes), the CMS (pages and posts
               in blocks with revisions and scheduled publishing, categories, media on disk or S3,
               menus, settings, redirects, contact messages, the public /site routes), the
               world's countries and Saudi Arabia's regions, governorates and cities seeded in
               Arabic and picked from in any form, made-up data in Arabic (db:demo), health
               checks, Swagger, rate limits, Arabic errors, Docker, unit and e2e tests;
               openapi.json checked
apps/web       React + Vite + Tailwind: sign-in (with the code step), a forgotten password,
               joining from an invitation, my account (password, two-step sign-in, devices),
               people (search, status, paging, add, invite, change, stop, delete), roles with the
               permission picker, the CMS under «الموقع» (a block editor, publishing, history,
               preview, the media library, menus, settings, messages); component and Playwright
               tests
apps/site      the public site: server-rendered (React Router), Arabic at the root and English
               under /en, home, pages, the blog, search, contact, sitemap, RSS, SEO tags; a simple
               design to restyle
apps/mobile    Expo (iOS and Android), right to left: sign-in (with the code step), a forgotten
               password, home, people with a role picker, my account (password, two-step sign-in
               opened in the authenticator app, devices); jest tests and the bundles
packages/      api-types (generated from openapi.json), api-client (one function per route, the
               session, the token refresh), shared, strings (Arabic), tokens (colours, fonts, icons)
```

`pnpm verify` at its root checks all of it; CI runs it and the web app's browser tests against
the real API. Every feature then starts from the generators: see
[`@rawasi/make`](https://github.com/rawasijs/rawasi/tree/main/packages/make).

## A feature added later

A project made without a feature takes it later, with the ones it needs (`create-rawasi add`, run
by `pnpm rawasi add` with the version the project was made with):

```bash
pnpm rawasi add accounts        # in the project: sign-in, people, staff roles, permissions
pnpm rawasi add organizations   # accounts come with them when the project has none
```

The project's root `package.json` says how it was made (`"rawasi"`: the version, apps, features,
database). The starter is made twice that way, without and with the features, laid out by the
project's Prettier, and the difference is merged into its files (`git merge-file`), its own changes
kept: where both only added lines at one place (a generated module and the feature's, above a
marker), both stay; lines both changed are marked `<<<<<<<`. `apps/api/openapi.json` and the
manifests are joined key by key, the types made again from the document, the new migrations
renamed to run after the project's own, and `apps/api/.env` given the settings it lacks (fresh
secrets, the first administrator's password). Then `pnpm install`; after it, `pnpm db:setup`,
`pnpm verify`, and `git diff` to review. A feature newer than the project comes with the latest
version instead (`npx create-rawasi@latest add places`), with any package it needs that the project
does not have yet.

## Another database later

A project on PostgreSQL moves to MySQL or MariaDB, and between those two (`create-rawasi use`, run
by `pnpm rawasi db use` with the version the project was made with). Commit first:

```bash
pnpm rawasi db use mysql        # in the project; --db docker|local, --database-url mysql://…
```

The starter is made twice the way the project was, on each database, and the difference merged in as
above: Docker, CI, production, the scripts, the texts, and the address in `apps/api/.env` (the old
one stays in a comment). `schema.prisma` is converted, the project's own models with the starter's,
and its migrations become one that makes every table. What it cannot move it says: a field only
PostgreSQL has stops it before anything is written; SQL in the project's code, and what its
migrations did besides tables, are listed with their lines. No data is moved, and the old database
is left as it is. A project made before `--engine` stays on PostgreSQL.

## Packages in the repository instead of npm

To keep the `@rawasi` packages in the project (a fork of Rawasi, or no network for them), pack
them from a built checkout of the repository: `npm create rawasi@latest acme -- --vendor ../rawasi`, or
`pnpm rawasi vendor --from ../rawasi` in an existing project (again to update; `--off` to go back
to npm).

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
