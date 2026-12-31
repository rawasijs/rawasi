# CLAUDE.md

A pnpm monorepo: the API, the web app, the public site and the phone app, and the packages they share. Started from
`create-rawasi`. Each app has its own `CLAUDE.md`: read it before working there.

| Path                  | What                                                                                              | Rules                   |
| --------------------- | ------------------------------------------------------------------------------------------------- | ----------------------- |
| `apps/api`            | NestJS + Prisma, `/api/v1` on :3000. Every rule, every write                                      | `apps/api/CLAUDE.md`    |
| `apps/web`            | The web app (React, Vite), :5173                                                                  | `apps/web/CLAUDE.md`    |
| `apps/mobile`         | The phone app (Expo, iOS and Android)                                                             | `apps/mobile/CLAUDE.md` |
| `apps/site`           | The public site (React Router, server-rendered), :5174: the CMS's content                         | `apps/site/CLAUDE.md`   |
| `packages/api-types`  | The API's types, generated from `apps/api/openapi.json`; never edited                             |                         |
| `packages/api-client` | `createApi` (one function per route); with accounts, the session and the token refresh            |                         |
| `packages/shared`     | What both apps show the same way: dates, statuses, list filters, error words                      |                         |
| `packages/strings`    | Every word the apps show: the admin's and the site's in Arabic and English, the phone's in Arabic |                         |
| `packages/tokens`     | Colours (all from one: `pnpm brand '#0f766e'`), fonts, corners, icons                             |                         |

## Rules for every app and package

- **The API owns the rules.** Totals, statuses, permissions, what is allowed: computed in
  `apps/api`, shown by the apps as returned. Hiding a button is a convenience; the API decides.
- **Shared code is never copied.** What every project needs comes from `@rawasi/*` (a gap is
  fixed in `rawasijs/rawasi`); what the web and the phone share goes in `packages/`. Apps never
  import each other (lint refuses it). Packages are TypeScript source (`exports` → `src/index.ts`),
  read by each app's bundler: there is nothing to build.
- **Types come from the API.** Change a route or a DTO → `pnpm api:types` → fix every call site in
  web and mobile, in the same change. `pnpm verify` fails while `openapi.json` or the types are
  stale.
- **Arabic, right to left:** every word is a key in `packages/strings`; layouts use logical sides
  (start/end); money is integer halalas; dates are read in Asia/Riyadh.
- **Lists are paged by the API** (20 a page; pickers 15, with search): never fetch everything and
  filter in an app.
- **One lockfile** at the root: `pnpm --filter <package> add <dependency>`, never `npm install`.
- **`pnpm verify` at the root** (formatting, then every package's typecheck, lint, tests and
  builds) passes before every commit.

<!-- rawasi:feature cms -->

## The site's content (the CMS)

`apps/api/src/modules/cms` keeps pages and the sections they share, posts, categories, media, menus, forms, settings, redirects and
messages, the site's identity, its options, its own words, its search settings and what measures its
visitors; `apps/web` edits them under «الموقع»; `apps/site` shows what is published. The rules all
three share come from `@rawasi/cms` (sections, blocks, links, slugs, publishing, SEO, menus, sitemap,
RSS) and `@rawasi/marketing` (the visitor's consent, the platforms' tags and what they are told). The
address of a page or a post (`/<slug>`, `/<folder>/<slug>`, `/blog/<slug>`, English under `/en`) is made by
the API's `sitePath` and answered as its `path`; the site's own pages are `sitePaths` in
`packages/shared`: change both together.

**A link is picked, never typed:** the admin's `LinkField` offers the site's pages by name, and
buttons that reach the site's people open `/whatsapp`, `/call` and `/email`, which follow the settings.
**A page of the site's own** (not the CMS's: a calculator, a map of branches) gets its line in the API's
`common/site-pages.ts` too, so that links to it are known to open; in `OPTION_PAGES` there as well, it is
opened and closed from «خيارات الموقع».

**A section of the project's own:** describe it in `apps/api/src/modules/cms/common/sections.ts`, draw it in
`apps/site/app/components/sections`, name it in `cms.sections` in `packages/strings`. The admin needs nothing.

<!-- rawasi:feature marketing -->

**What adverts bring:** the site counts where each visit came from and sends it with whatever a visitor
sends (`<SourceField />`); `apps/api/src/modules/marketing` keeps it with the request, adds what was spent,
and tells the ad platforms; `apps/web` shows it under «التسويق». A form or a payment of the project's own
joins with `marketing.happened(…)` (`apps/api/CLAUDE.md`). Never write `utm_` parameters by hand: a
campaign's links are `campaignLink`'s.

<!-- rawasi:end marketing -->

<!-- rawasi:end cms -->
<!-- rawasi:feature follow-ups -->

## Follow-ups

Who goes back to each record the team answers, on which day, and what was said: kept in
`apps/api/src/modules/follow-ups`, shown in `apps/web` under «المتابعات» and on the record's own page. The
site's messages are followed, where there is a site. A record of the project's own that people go back to (a
booking, a quotation) joins with `followUps.opened(…)`: never an "assigned to", a "next call" or a notes
field on its own table (`apps/api/CLAUDE.md`, `apps/web/CLAUDE.md`).

<!-- rawasi:end follow-ups -->
<!-- rawasi:feature webhooks -->

## Other systems told of what happens

The team adds a system's address in the settings and picks what it is told of; each delivery is signed, tried
again, and kept a month. Kept in `apps/api/src/modules/webhooks`. A generated module's records are offered by
themselves; something else that happens joins with `webhooks.happened(…)`: never a `fetch` to another system
from a module (`apps/api/CLAUDE.md`).

<!-- rawasi:end webhooks -->
<!-- rawasi:feature approvals -->

## Approvals

What needs others to agree first: kinds of requests («طلب شراء», «إجازة») with who decides step by step, set
by the team in the web app, asked for by people under «الموافقات». Kept in `apps/api/src/modules/approvals`.
A record of the project's own that needs a yes (an expense, a discount, a refund) asks with
`approvals.ask(…)`: never an `approved_by`, a "waiting for approval" list or a manager's email of its own
(`apps/api/CLAUDE.md`).

<!-- rawasi:end approvals -->
<!-- rawasi:feature payment-links -->

## Payment links

An amount asked of a customer, paid from a link they open: kept in `apps/api/src/modules/payment-links`,
shown in `apps/web` under «روابط الدفع», the payer's page at `/pay/<token>`. A record of the project's own that
a customer pays for (a booking, a quotation) asks with `paymentLinks.ask(…)`: never a gateway, a webhook or a
"paid" switch of its own (`apps/api/CLAUDE.md`, `apps/web/CLAUDE.md`).

<!-- rawasi:end payment-links -->
<!-- rawasi:feature connections -->

## Outside programs

Claude, ChatGPT, Gemini and the company's other systems work in the app as a person, within what that
person allowed: over MCP at `/api/v1/mcp`, or with a key (`apps/api/src/modules/connections`,
`apps/web/src/features/connections`). Their tools are the API's own routes: nothing is written for them
alone. The proxy in front sends `/.well-known/oauth-*` to the API beside `/api` (`deploy/Caddyfile`).

<!-- rawasi:end connections -->

## Commands

```bash
pnpm install
pnpm db:setup                        # the database (the project's own, Docker or DATABASE_URL), its tables, the seed
# rawasi:feature accounts
pnpm db:demo                         # made-up people and records in Arabic to work with, each module's too; not twice
# rawasi:end accounts
pnpm db:start / pnpm db:stop         # that database, in the background (its data stays)
pnpm dev                             # the database, the API (:3000/api/v1, Swagger at /docs), web (:5173), site (:5174)
pnpm dev:mobile                      # Expo: the phone app, on the same Wi-Fi as this computer
pnpm rawasi doctor                   # what is missing to run (Node, packages, .env, database, ports), with each fix
pnpm ai:update                       # after upgrading the @rawasi packages: the AI tools' rules and skills again
pnpm prod:init && pnpm prod:up       # production on one server with Docker (deploy/): HTTPS, migrations, seed
pnpm prod:backup / pnpm prod:backups # there: a backup now (one is taken every night), and what there is
pnpm prod:restore <name>             # there: the database and the files back to one of them
pnpm db:migrate                      # after changing prisma/schema.prisma: a new migration
pnpm api:types                       # after an API change: openapi.json → packages/api-types
# rawasi:feature accounts
pnpm rawasi make:page invoices        # a module's screens in both apps, from openapi.json
# rawasi:end accounts
pnpm verify                          # everything (the API's e2e tests need DATABASE_URL)
pnpm rawasi add accounts             # a feature it was made without (and what it needs), merged in
pnpm rawasi db use <database>        # the project moved to another database (commit first; no data moves)
pnpm rawasi vendor --from ../platform # the @rawasi packages in vendor/, no registry token
```
