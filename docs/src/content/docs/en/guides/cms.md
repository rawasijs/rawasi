---
title: The CMS and the site
description: The site's pages, posts, media and menus, managed from the admin and served by a public site search engines read.
---

Every project started from `create-rawasi` has a full content management system, in three places:

```
apps/api    modules/cms: pages, posts, categories, media, menus, settings, messages, redirects
apps/web    the admin's «الموقع» group: all of the above, with a block editor, publishing, preview, history
apps/site   the public site: server-rendered (React Router), Arabic at the root and English under /en
```

The rules all three need (blocks, safe links, Arabic slugs, scheduled publishing, SEO tags, the
sitemap and RSS) are in one package: `@rawasi/cms`.

## Start

```bash
pnpm db:migrate && pnpm db:seed   # the tables, and a first site: home, about, privacy, a post, menus
pnpm dev:api                      # http://localhost:3000
pnpm dev:web                      # the admin: «الموقع» in the menu
pnpm dev:site                     # the public site: http://localhost:5174
```

`db:seed` makes the first site once (while the site has no settings yet), then leaves it to you.

## Content: blocks, never HTML

A page's or a post's body is a list of blocks the editor fills and the site draws: a heading (three
sizes), a paragraph, a list (bullets or numbers), a quote, an image from the library, a video
(YouTube or Vimeo only), a button, a divider, and questions and answers. HTML is never stored, so
no script reaches the site through its content.

Paragraphs, lists, quotes and answers may carry `**bold**`, `*italic*` and `[a link](/contact)`;
the editor's buttons put them around the selected words. A link is a path on the site,
`https://`, `mailto:` or `tel:`; anything else (`javascript:`) stays text.

The API checks every block (`validateBlocks`), and each problem comes back as
`CMS_BLOCK_INVALID` with its field (`blocks.3.text`) and reason, shown under that field.

## Publishing

| State     | Meaning                                                                         |
| --------- | ------------------------------------------------------------------------------- |
| Draft     | only the team sees it                                                           |
| Scheduled | published at a time still ahead: it appears by itself when due, no job involved |
| Published | everyone sees it                                                                |
| Archived  | taken down, kept                                                                |

- **Publishing is its own permission** (`cms-pages:publish`, `cms-posts:publish`): writers draft,
  editors decide what goes public.
- **Every save keeps the version before it** (the last 30), any of them restorable.
- **Nobody's change is lost:** a save sends the version it was opened at; if someone saved in
  between, it is refused (`CMS_EDIT_CONFLICT`) and the editor offers to open it again.
- **Preview:** a signed link shows the draft on the site as it will look, for an hour, kept out of
  search engines.

## Addresses and languages

| What              | Its address                                |
| ----------------- | ------------------------------------------ |
| A page            | `/<slug>`, in English `/en/<slug>`         |
| A post            | `/blog/<slug>`                             |
| A category, a tag | `/blog/category/<slug>`, `/blog/tag/<tag>` |
| Search, contact   | `/search`, `/contact`                      |

- **Slugs are made from titles**, in Arabic as typed (`من-نحن`), without tashkeel or tatweel,
  numbered when taken (`news-2`). The site's own addresses (`blog`, `contact`, `search`…) are
  reserved.
- **Changing a published page's slug breaks no link:** its old address redirects (301) by itself.
- **A previous site's pages** go in «التحويلات» (redirects: `/about-us.html` → `/من-نحن`).
- **Translations:** an English page is linked to its Arabic original, so the language switch
  leads to it, with `hreflang` tags on the page and in the sitemap.
- **Settings** (the site's name, line, description, address) are in Arabic and English; an empty
  English one falls back to Arabic. Each language has its own menus.

## Media

JPEG, PNG, WebP and GIF images, and PDFs, up to `MEDIA_MAX_MB` (10 by default). The type is read
from the file's bytes, never its name; SVG is refused (it can carry script). Image sizes are read
on upload (phone photos' rotation included), so pages do not jump when images arrive. A file the
site shows (in a block, as a cover or the logo) is never deleted.

| Variable         | Value                                                                        |
| ---------------- | ---------------------------------------------------------------------------- |
| `STORAGE_DRIVER` | `local` (`STORAGE_DIR`; `/app/storage` in Docker, on a volume) or `s3`       |
| `S3_*`           | with `s3`: `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT` for R2 or MinIO, the keys |
| `MEDIA_BASE_URL` | where files are read from: the API's `/api/v1/site/media`, or a CDN          |
| `SITE_URL`       | the public site's address: previews and «view on the site» open there        |

## The contact form

Visitors' messages are kept in «الرسائل» (messages) and emailed in the background to the site's
address from the settings. An email or a mobile to answer on is required; a hidden field only
robots fill makes a message be dropped. Sending is limited to 20 messages a minute per address
calling the API, and the site's server sends every visitor's message, so the limit is shared:
put a firewall or a CDN that limits per visitor in front of the site if you need one.

## Permissions

`cms-pages` and `cms-posts` (view, create, update, delete, publish); `cms-categories`,
`cms-media` and `cms-redirects` (view, create, update, delete); `cms-menus` and `cms-settings`
(view, update); `cms-messages` (view, update, delete). Given in roles like any other. The public
site's routes (`/api/v1/site`) need no sign-in and show only what is published.

## Change the design

The public site is a simple design to start from: its components are in
`apps/site/app/components` (header, footer, post card, the blocks), all Tailwind classes and the
colours of `packages/tokens`. Change them freely: the data comes from the API as it is, and the
site's words, in both languages, are in `packages/strings/src/site.ts`.

## Other kinds of content

Services, projects or a team are ordinary modules: `pnpm rawasi make:module services --fields
"…"`, their admin screens with `make:page`, then a route in `apps/site` that reads them. What text
and pictures can say is a page with blocks.
