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
- **The menu** is `apps/web/src/layout/links.ts`: the app's own pages at the top (`make:page` adds
  its pages there), the rest in groups that fold. A group with one page open to the person shows as
  that page.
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
[The CMS and the site](../cms/).

Each app has a `CLAUDE.md` with its rules in detail, for you and for coding assistants alike.
