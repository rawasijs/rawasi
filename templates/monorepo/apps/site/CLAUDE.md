# apps/site — CLAUDE.md

The public website: what the CMS publishes (pages, posts, categories, menus, the site's details),
in Arabic at the root and English under `/en`. React Router 8 in framework mode, rendered on the
server for every request (search engines and WhatsApp/X link previews read the HTML), Tailwind 4.
It only reads the API's public routes (`/api/v1/site`, no sign-in) and posts what visitors send.
Commands run in `apps/site`.

```
app/
├── root.tsx        # <html lang dir>, fonts, the site's details (loader), the 404/error page
├── routes.ts       # every address, each twice: Arabic (`ar-…`) and under /en (`en-…`)
├── routes/         # home, blog (+ category, tag), post, page, search, contact, preview,
│                   #   not-found (*), and the files: sitemap.xml, rss.xml, robots.txt,
│                   #   llms.txt
├── components/     # Shell (Header, Footer, the chat button, the closed sign), Blocks, Article, …
│   ├── sections/   # a component for each section type of the API's catalogue
│   └── studio.tsx  # the site inside the admin's page editor (`/studio`)
├── lib/            # *.server.ts run only on the server: env, the API client, the site's details, feeds
└── app.css         # Tailwind, the tokens' colours and fonts, `.prose` (the content's styles)
```

## Routes and the API

| Address (and `/en/…`)                                             | Module                              | API (`/api/v1/site/…`)                            |
| ----------------------------------------------------------------- | ----------------------------------- | ------------------------------------------------- |
| `/`                                                               | `home.tsx`                          | `home`                                            |
| `/blog`, `/blog/category/:slug`, `/blog/tag/:tag`                 | `blog.tsx`                          | `posts` (`page`, `category`, `tag`), `categories` |
| `/blog/:slug`                                                     | `post.tsx`                          | `posts/:slug`                                     |
| `/:slug`, `/:folder/:slug`                                        | `page.tsx`                          | `pages/:slug`; its form: `POST messages`          |
| `/search?q=`                                                      | `search.tsx`                        | `search` (2 letters at least)                     |
| `/contact`                                                        | `contact.tsx`                       | `POST messages`, `POST forms/:id` (its `action`)  |
| `/whatsapp?text=`, `/call`, `/email`                              | `reach.ts`                          | none: a redirect to the settings' number or email |
| `/preview?token=`                                                 | `preview.tsx`                       | `preview`                                         |
| `/sitemap.xml`, `/rss.xml`, `/robots.txt`                         | `sitemap.ts`, `rss.ts`, `robots.ts` | `sitemap`, `feed`                                 |
| `/llms.txt`                                                       | `llms.ts` (`lib/llms.server.ts`)    | `pages`; a 404 for a site closed to search or AI  |
| `/studio`                                                         | `studio.tsx`                        | none: the admin sends what it holds               |
| anything else                                                     | `not-found.tsx`                     | `redirect`, `POST missing`                        |
| `/chat/live`, `POST /chat/request` (no page, with `visitor-chat`) | `chat.ts`, `chat-request.ts`        | `chat`, `POST chat/request`                       |
| `POST /visit` (no page)                                           | `visit.ts`                          | `POST visits` (`useVisits`, in the root)          |

Every page also gets `GET /site` (name, logo, menus, contact, options) through the root's loader. A
route that needs them asks `siteOf({ url, context })`: they are fetched once a request.

**A loader, an action and the middleware read the address from their `url`, never `request.url`:** a
page followed by script has its data asked for at another address (`/en.data?_routes=root`), and one
read from there would be answered in the wrong language.

- **Addresses:** a page, a post, a translation, a search result and a sitemap entry come with their `path`;
  the site's own (the blog, a category, a tag) come from `sitePaths` in `@starter/shared`. Never write
  `/blog/${slug}` by hand. A page asked for in a folder it is not in answers 301 to its `path`. The language is read from the address (`splitLocale`).
- **Missing content:** a page's or a post's 404 with `CMS_MOVED` answers 301 to its new slug; any
  other 404, and every unknown address, asks `site/redirect` (the admin's redirects) before the 404
  page (`lib/not-found.server.ts`), and tells the admin of it (`POST missing`): pass the loader's `request`
  for an address the site does not have, leave it out for one it has and keeps closed. `Location` headers are ASCII (`asciiLocation`).
- **The language switch** leads to the entry's translation: a loader returns `languages` (and
  `switchTo` where there is no translation), the header reads them from the matched routes.
- **SEO:** every route's `meta` is `metaFor` (`@rawasi/cms`'s `seoTags`): «title | site», the
  description, canonical and hreflang links (absolute, `SITE_URL`), Open Graph and Twitter cards.
  Search, previews and the 404 page are `noindex`.
- **The identity** (`site.look`, chosen in the admin): `lib/look.ts` writes it as the variables the
  classes read (colours worked out from the brand's one, fonts, corners). A `ground-*` class sets the
  colours for everything on it: use `bg-accent-fill`/`text-on-accent` for a button and `text-accent`
  for words, never a colour by name.
- **The site's options** (`site.options`, «خيارات الموقع» in the admin): a page of the site's own
  (blog, search, contact) opens with `openPage('blog', at)`, which answers 404 while it is closed,
  and takes its title and first words from `pageWords(options, 'blog', words)`: whatever leads there
  asks `isOpen` first. A closed site answers every page 503 with the sign (`Closed`; previews and the
  studio stay open): a sign, not a lock, since the API still answers what is published.
- **What is measured** (`site.tracking`, «القياس والخصوصية» in the admin; the rules are
  `@rawasi/marketing`'s): the platforms' tags are one script in the head (`AnalyticsTags`) that waits for
  the visitor's word where they are asked. The bar is `ConsentBar` (in `Shell`), the way back to it
  `ConsentLink` (in the footer). What happens on a page is told with `useTell('lead', { id })`
  (`lib/moments.ts`), once a number; a press on WhatsApp or the phone is told by itself. Never add a
  platform's script by hand: it would run before the visitor agrees. A page kept by a CDN is the same
  for everyone, so only the browser knows the answer (`lib/consent.ts`); a preview, the studio
  (`isStaffPage`) and the closed site measure nobody.
- **What stands around a page** is its `frame` (`Shell`'s `usePage`): the site's header and footer,
  `minimal` (an offer: the logo, the number to call, the policies) or `none`.
- **Links to the site's people** are `/whatsapp`, `/call` and `/email`: `useLinkTo(href)` turns one
  into what the settings hold, and `ContentLink` uses it. A button that opens nothing is left out
  (`useOpens`), and kept in the studio while its page is being written.
- **The footer** is rows of cells of items (`site.look.footer.rows`), drawn by `Footer`: a row's
  `layout` is its grid on a wide screen, cells stack on phones (a map, pictures and licences are in
  `FooterParts`); an item with nothing to show is left
  out, and so is a row left empty.
- **Sections:** a type is described in the API (`modules/cms/common/sections.ts`) and drawn by its
  component in `components/sections`, listed in `SECTIONS`. One with nothing to show yet (the latest
  posts before the first) is left out on the site. Its texts go through `Words`/`Heading`
  (typed over in the studio), its pictures through `Film`/`Photo` (cropped around their point). It
  must read without script and with less motion (`pinned:` classes apply only when both allow it). One
  that opens a page with its title is in `opensWithTitle` (`sections/kinds.ts`), so the page adds no
  second `<h1>`.
- **A form of the site** is `MessageForm`, or `StaffForm` for one the staff built (`/cms/forms`, its
  questions asked by kind), on the contact page and in any page's own section. Both stand in
  `FormFrame`, and every
  route that may hold one has `receiveMessage` (`lib/message.server.ts`) as its `action`: it answers in
  place with script, and by `?sent=<number>` without. What it asks for is `asksOf` in `lib/contact.ts`. A
  form or a price lies on a `ground-paper` card, readable on whatever ground the section has.
- **Today** is `useToday()` (`lib/today.ts`), never `new Date()`: a page a CDN keeps was made on another
  day.
- **The studio** draws what the admin sends (a part in `fixed` is kept elsewhere: chosen, never typed over),
  listens only to `APP_URL`, saves nothing, and is never indexed
  (`packages/shared/src/studio.ts` is what the two say to each other).
- **Caching** (`lib/cache.ts`): pages `public, max-age=0, s-maxage=60, stale-while-revalidate=600`
  (put a CDN in front); search, contact and previews `no-store`; the XML and text files five
  minutes.

<!-- rawasi:feature visitor-chat -->

## The chat with the site's assistant

`VisitorChat` (in `Shell`) asks `GET /chat/live` once the page is quiet, and draws nothing while the
staff have the chat off, so a page a CDN keeps never says either. Its button stands over WhatsApp's and
over the consent bar; open, it is the whole screen on a phone (`lib/overlay.ts`) and a card in the corner
elsewhere. What was said stays for the tab (`sessionStorage`). An answer is drawn by `Answer`: paragraphs,
lists, bold and links to the site's own pages, never HTML. A name and a mobile go to `POST /chat/request`.

<!-- rawasi:end visitor-chat -->
<!-- rawasi:feature marketing -->

## What brings visitors

`useArrivals` (`lib/arrivals.ts`, in the root) tells the API what the admin's marketing report counts, by
`POST /arrival` (`countArrival`): where a visit came from as it begins, each page of the CMS once a
visit, and whoever pressed WhatsApp or the phone there. It counts adverts and pages, for every visitor;
a click's own id is never in it, and a robot, a preview, the studio and a closed site are not counted.

A form says where its visitor came from in the hidden field `source` (`SourceField`): what the page's
address says, without script; with it, the advert they arrived by (`rememberSource` of
@rawasi/marketing: kept for the tab, and for their next visits only once they agree). `receiveMessage`
adds what the platforms' own cookies say (`browserSignals`), and the API keeps of it what the visitor's
answer allows. **A form of the project's own** (a booking) puts `<SourceField />` in it and sends the
same two to its own route, which gives them to `marketing.happened(…)`.

<!-- rawasi:end marketing -->

## Rules

- **Server-only code** lives in `*.server.ts` (the API's address never reaches a browser) and
  takes the client as an argument, so its tests pass a fake one.
- **What a visitor sends** (a form, a visit) goes through `siteApi(locale, request)`: with their
  request, the API counts it against them alone (`SITE_API_KEY`). A read needs no request.
- **Content is never HTML:** `Blocks` draws each block as React elements, inline formatting from
  `parseInline`; links from the content go through `ContentLink` (`safeHref`: no `javascript:`).
- **Words** from `@starter/strings` (`SITE_STRINGS`, both languages: add a word to `siteAr` and
  `siteEn` together) through `lib/i18n.ts` (`useStrings`, `t`, `plural`), the staff's in place of those they changed («كلمات الموقع»): a loader or an
  action passes the site, `stringsFor(locale, await siteOf(…))`; a word that has its own field in the admin
  goes in `SITE_WORDS_ELSEWHERE`. Dates with `formatDate`
  (Riyadh, Latin digits).
- **RTL first:** logical classes only (`ms-`, `pe-`, `start-`, `text-start`); colours from the
  tokens (`bg-surface`, `text-ink`, `text-brand`, …); `forward`/`back` icons take `directional`.
- **Arabic lines** (`@starter/tokens/lines.css`, for whichever font the identity has): a title's size
  comes with its line, `leading-title` where the size is one of its own (`text-[25px]`), never
  `leading-tight`: the tails of «ح» and «ي» touch the letters under them. A line that may not fit is
  `truncate` or `line-clamp-3`, never `overflow-hidden` by hand, which cuts the dots under «ي».
- **Works without script:** links, the search form, the message forms (Post/Redirect/Get), the menus
  (`<details>`). Script only adds client-side navigation and closing the menus on Escape.
- **Tests** beside the code (`*.test.ts(x)`, Vitest + Testing Library, no React Router plugin).

## Restyling

The look is Tailwind classes in the components and the tokens' colours (`pnpm brand '#0f766e'`
writes them). The column every page stands in, the buttons and the fields are `lib/ui.ts`: change them
there, once. The content's typography is `.prose` in `app/app.css`; the frame is
`Header`, `Footer` and `Shell`; lists are `PostCard` and `Pagination`; the home page's hero is in
`routes/home.tsx`.

## Environment

| Variable           | Default                        | What                                                           |
| ------------------ | ------------------------------ | -------------------------------------------------------------- |
| `API_URL`          | `http://localhost:3000/api/v1` | The API as this server reaches it (never sent to browsers)     |
| `SITE_URL`         | `http://localhost:5174`        | The site's public address: canonical links, sitemap, RSS       |
| `APP_URL`          | `http://localhost:5173`        | The admin's address: the only one that may open `/studio`      |
| `SITE_API_KEY`     | none                           | The API's own `SITE_API_KEY`: it says whose each call is       |
| `TRUST_PROXY_HOPS` | `1`                            | The proxies in front: which `X-Forwarded-For` is the visitor's |
| `PORT`             | `3000`                         | `pnpm start`'s port (`pnpm dev` uses 5174)                     |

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
