# apps/site — CLAUDE.md

The public website: what the CMS publishes (pages, posts, categories, menus, the site's details),
in Arabic at the root and English under `/en`. React Router 8 in framework mode, rendered on the
server for every request (search engines and WhatsApp/X link previews read the HTML), Tailwind 4.
It only reads the API's public routes (`/api/v1/site`, no sign-in) and posts the contact form.
Commands run in `apps/site`.

```
app/
├── root.tsx        # <html lang dir>, fonts, the site's details (loader), the 404/error page
├── routes.ts       # every address, each twice: Arabic (`ar-…`) and under /en (`en-…`)
├── routes/         # home, blog (+ category, tag), post, page, search, contact, preview,
│                   #   not-found (*), and the files: sitemap.xml, rss.xml, robots.txt
├── components/     # Shell (Header, Footer), Blocks, Article, PostCard, Pagination, …
├── lib/            # *.server.ts run only on the server: env, the API client, redirects, feeds
└── app.css         # Tailwind, the tokens' colours and fonts, `.prose` (the content's styles)
```

## Routes and the API

| Address (and `/en/…`)                             | Module                              | API (`/api/v1/site/…`)                            |
| ------------------------------------------------- | ----------------------------------- | ------------------------------------------------- |
| `/`                                               | `home.tsx`                          | `home`                                            |
| `/blog`, `/blog/category/:slug`, `/blog/tag/:tag` | `blog.tsx`                          | `posts` (`page`, `category`, `tag`), `categories` |
| `/blog/:slug`                                     | `post.tsx`                          | `posts/:slug`                                     |
| `/:slug`                                          | `page.tsx`                          | `pages/:slug`                                     |
| `/search?q=`                                      | `search.tsx`                        | `search` (2 letters at least)                     |
| `/contact`                                        | `contact.tsx`                       | `POST messages` (the route's `action`)            |
| `/preview?token=`                                 | `preview.tsx`                       | `preview`                                         |
| `/sitemap.xml`, `/rss.xml`, `/robots.txt`         | `sitemap.ts`, `rss.ts`, `robots.ts` | `sitemap`, `feed`                                 |
| anything else                                     | `not-found.tsx`                     | `redirect`                                        |

Every page also gets `GET /site` (name, logo, menus, contact) through the root's loader.

- **Addresses** come from `sitePaths` in `@starter/shared` (the API builds the same ones); never
  write `/blog/${slug}` by hand. The language is read from the address (`splitLocale`).
- **Missing content:** a page's or a post's 404 with `CMS_MOVED` answers 301 to its new slug; any
  other 404, and every unknown address, asks `site/redirect` (the admin's redirects) before the 404
  page (`lib/not-found.server.ts`). `Location` headers are ASCII (`asciiLocation`).
- **The language switch** leads to the entry's translation: a loader returns `languages` (and
  `switchTo` where there is no translation), the header reads them from the matched routes.
- **SEO:** every route's `meta` is `metaFor` (`@rawasi/cms`'s `seoTags`): «title | site», the
  description, canonical and hreflang links (absolute, `SITE_URL`), Open Graph and Twitter cards.
  Search, previews and the 404 page are `noindex`.
- **Caching** (`lib/cache.ts`): pages `public, max-age=0, s-maxage=60, stale-while-revalidate=600`
  (put a CDN in front); search, contact and previews `no-store`; the XML and text files five
  minutes.

## Rules

- **Server-only code** lives in `*.server.ts` (the API's address never reaches a browser) and
  takes the client as an argument, so its tests pass a fake one.
- **Content is never HTML:** `Blocks` draws each block as React elements, inline formatting from
  `parseInline`; links from the content go through `ContentLink` (`safeHref`: no `javascript:`).
- **Words** from `@starter/strings` (`SITE_STRINGS`, both languages: add a word to `siteAr` and
  `siteEn` together) through `lib/i18n.ts` (`useStrings`, `t`, `plural`); dates with `formatDate`
  (Riyadh, Latin digits).
- **RTL first:** logical classes only (`ms-`, `pe-`, `start-`, `text-start`); colours from the
  tokens (`bg-surface`, `text-ink`, `text-brand`, …); `forward`/`back` icons take `directional`.
- **Works without script:** links, the search form, the contact form (Post/Redirect/Get), the menus
  (`<details>`). Script only adds client-side navigation and closing the menus on Escape.
- **Tests** beside the code (`*.test.ts(x)`, Vitest + Testing Library, no React Router plugin).

## Restyling

The look is Tailwind classes in the components and the tokens' colours (`@starter/tokens/theme.css`:
change the brand there). The content's typography is `.prose` in `app/app.css`; the frame is
`Header`, `Footer` and `Shell`; lists are `PostCard` and `Pagination`; the home page's hero is in
`routes/home.tsx`.

## Environment

| Variable   | Default                        | What                                                       |
| ---------- | ------------------------------ | ---------------------------------------------------------- |
| `API_URL`  | `http://localhost:3000/api/v1` | The API as this server reaches it (never sent to browsers) |
| `SITE_URL` | `http://localhost:5174`        | The site's public address: canonical links, sitemap, RSS   |
| `PORT`     | `3000`                         | `pnpm start`'s port (`pnpm dev` uses 5174)                 |

The API's `SITE_URL` is the same address (its preview links open here), and its `MEDIA_BASE_URL`
must be reachable from browsers (images are linked, not proxied). `SITE_URL` is read when building
too (`react-router.config.ts`): React Router refuses a form posted from an origin other than the
server's own, and behind a proxy that ends TLS the server sees `http://` while browsers send
`https://`, so its host is the one origin allowed besides (Docker: `--build-arg SITE_URL=…`).

## Commands

```bash
pnpm dev         # http://localhost:5174 (API_URL, from the shell or .env)
pnpm verify      # typecheck (with `react-router typegen`), lint, tests, build
pnpm build && pnpm start   # the built server: react-router-serve on PORT
```

Docker: `docker build -f apps/site/Dockerfile --build-arg SITE_URL=https://example.sa -t site .` from
the repository's root.
