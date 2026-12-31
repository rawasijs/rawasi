---
name: rawasi-site
description: Change this project's public website or what its manager builds pages from. Use when asked for a new section in the page builder, a new page of the site (branches, a calculator), a form visitors send, a change to the header, the footer or the site's style, or anything about its links, search results or speed.
---

# The public website

**First, is it content?** Words, pictures, pages, menus, colours, fonts and the header's button are the
manager's: they are changed in the admin («الموقع»), never written into the code. Code is for a new
_kind_ of thing. The rules in full are in `apps/site/CLAUDE.md`. A form that only asks questions and is
answered by the team is content too: the manager builds it in «النماذج».

**A new section** (a map of branches, a team, a timetable). The admin's form is drawn from its
description: there is nothing to write in `apps/web`.

1. Describe it in `apps/api/src/modules/cms/common/sections.ts`: its type and its fields.
2. Name it, its fields and its options in `cms.sections` in `packages/strings/src/ar.ts` and `en.ts`.
3. Draw it in `apps/site/app/components/sections` and list it in `SECTIONS` (`index.tsx`): its texts in
   `Words` and `Heading`, so they are typed over in the editor; its pictures in `Photo` or `Film`; its
   buttons in `ContentLink`. With nothing to show yet, it draws nothing.
4. A test beside it, then look at it in the editor and on the site.

**A new page of the site's own** (not one the manager writes):

1. Its file in `apps/site/app/routes`, its route in `app/routes.ts` with `bothLanguages(…)`, above the
   CMS's `:slug`; its address in `sitePaths` (`packages/shared/src/site.ts`).
2. Its line in `apps/api/src/modules/cms/common/site-pages.ts` (links to it are then known to open, and
   it is offered where a link is picked) and its first word in `RESERVED_PAGE_SLUGS`. In
   `OPTION_PAGES` too, the manager may close it and word it: open it with `openPage(…)`.
3. `meta` is `metaFor(…)`, `headers` say how long it is kept, and it goes in the sitemap
   (`lib/feeds.server.ts`).

**Always:**

- A loader reads its `url` argument, never `request.url`. What a visitor sends goes through
  `siteApi(locale, request)`, so that each visitor has a limit of their own.
- Links are `ContentLink`, `<Link to={page.path}>` for a page or a post (the API gives each its `path`, with
  its folder) or `<Link to={sitePaths.…}>` for the site's own. WhatsApp, a call and an email are `/whatsapp`,
  `/call` and `/email`, which follow the settings.
- Words are in `packages/strings` in both languages; colours are tokens on a `ground-*`; the column,
  the buttons and the fields come from `lib/ui.ts`.
- No tag of an ad platform is written by hand: its code goes in «القياس والخصوصية», which asks the
  visitor first.
- It reads and works without script, on a phone, in English, and with less motion. Check all four.
