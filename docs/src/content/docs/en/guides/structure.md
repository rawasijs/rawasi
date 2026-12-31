---
title: Project structure
description: What a project holds, and how data travels from the database to the screen.
---

```
apps/api        the API: NestJS and Prisma, on /api/v1, over PostgreSQL, MySQL or MariaDB
apps/web        the web app: React, Vite and Tailwind
apps/mobile     the phone app: Expo (iOS and Android)
apps/site       the public site: the CMS's pages and posts, server-rendered (React Router)
packages/       what the apps share:
  api-types     the API's types, generated from apps/api/openapi.json
  api-client    one function per route, the session, the token refresh
  shared        what both apps show the same way: dates, money, form checks
  strings       every word the apps show: in Arabic, the site's in Arabic and English
  tokens        colours, fonts and icons
```

## How data travels

1. **The API owns the rules.** Totals, statuses and permissions are computed there, and the apps
   show them as they come. Hiding a button is only a convenience: the API decides.
2. **`pnpm api:types`** writes `apps/api/openapi.json` from the code itself, then its types in
   `packages/api-types`.
3. **`packages/api-client`** calls each route with those types, and both apps use it through their
   stores.
4. A changed route is followed by `pnpm api:types`, and any call that is no longer right shows up as
   a type error in both apps. `pnpm verify` refuses the project while `openapi.json` or the types
   are stale.

## How the admin looks

- **The project's colour:** `pnpm brand '#0f766e'` writes every colour of the apps from that one:
  the web in its light and dark themes, the site and the phone. A colour too pale for white words is
  darkened until they read, and the tests check the contrast.
- **The menu** is `apps/web/src/layout/links.ts`: what is used every day at the top (`make:page` adds
  its pages there), the rest in groups that fold. A group with one page open to the person shows as
  that page.
- **Settings:** what is set once (the organization, the site, accounts, roles, the activity log) are
  cards on one page, listed in `apps/web/src/layout/settings.ts`, so they do not crowd the menu.
- **A record is a page:** what you open from a list takes the page's width and has its own address
  (`/teams/<id>`), not a narrow pane beside the list. Its list is `RecordsPage` and its page
  `RecordPage`, in `apps/web/src/components/records`; one bar saves (`SaveBar`), shown while something
  is unsaved, and you are asked before leaving it.
- **A page that breaks** is replaced by a message and a button to try again, and the menu goes on
  working. After a release, an open tab loads itself again when it needs a file that is gone.
- **The search** (`⌘K`, `Ctrl K`) reaches every page the person may open, and the quick actions
  (`layout/actions.ts`).
- **The home page** is cards in `features/home/HomePage.tsx`; each person orders them and hides the
  ones they do without. Add your project's card to `BLOCKS`, what waits for a person to
  `useAttention.ts`, and your figures to `useFigures.ts`.

## The rules

- **Never copy code between the apps.** What they share goes in `packages/`; what every project
  needs comes from the `@rawasi` packages.
- **Arabic first.** Every word is a key in `packages/strings`, layouts use logical sides (start and
  end, not left and right), money is in halalas, and dates are read in Asia/Riyadh.
- **Lists are paged by the API:** 20 a page, and 15 in pickers, with search. Nothing is fetched
  whole and filtered in an app.
- **`pnpm verify`** at the root before every commit.

The site's content (pages, posts, media, menus) is managed from the admin: see
[The CMS and the site](../cms/). Campaigns' pages and what they bring are in [Marketing](../marketing/),
who answers each message, and when, in [Follow-ups](../follow-ups/), and who agrees to each request in
[Approvals](../approvals/).

Each app has a `CLAUDE.md` with its rules in detail, for you and for coding assistants alike.
