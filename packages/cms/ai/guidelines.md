A site's content rules, shared by the API, the admin and the public site.

- Bodies are blocks: check them with `validateBlocks` (each problem with its path), show them with
  `blocksToHtml` (escaped), `blocksToText`, `excerptOf`, `readingMinutes`, `outlineOf`.
- A page's full-width parts are `section` blocks: describe a type with `sectionCatalog` and pass the
  catalogue to `validateBlocks`, `blocksToText` and `excerptOf`; show `liveBlocks(blocks, now)` only. A
  day is a `date` field (`2026-12-31`), never a text to be typed. Phones show `phoneData(block)` (`block.phone` holds only what
  differs: words, links, files).
- A section names a record of the app's (a form) with a `pick` field and its `from`, never a typed id or a
  `choice` filled as it runs: check that what `picksOf(blocks, catalogue)` gives is there, and keep it
  beside the entry, so a record in use is not deleted.
- Inline text is `**bold**`, `*italic*`, `[link](/x)` through `parseInline`; links go through
  `safeHref` (never `javascript:`).
- A link is picked, never typed: `readLink` / `writeLink` between an address and what it opens (a page,
  a part of this page, WhatsApp, a call, an email, elsewhere). Buttons that reach the site's people use
  its own contacts (`/whatsapp`, `/call`, `/email`; `SITE_CONTACTS`) and are drawn through
  `contactHref(href, details)`: null means there is nothing to open, so the button is left out.
- `linksOf(blocks, catalogue)` is every link of a body with its path; keep `sitePathsOf` of them beside
  the entry, and compare addresses by `sitePathOf`.
- Slugs: `slugify` (Arabic-aware), `nextFreeSlug`, `isSlug`.
- Publishing: `publishState`, `isLive` (a future `publishedAt` is scheduled).
- `seoChecks`, `seoScore` (the admin and the API judge a page by the same rules), `structuredData`
  (a local business's hours and place with `business`; `pointOfMapLink` reads a maps link).
- A map in a page: `mapAddressIn` what was pasted, `isMapAddress` to accept it, `mapOf` for its link and
  the map to draw, `mapIn` for the page's language. Never put a typed address in an `<iframe>` yourself.
- `seoTags` says `max-image-preview:large` for every page that may be found; `sitemapXml` takes
  each page's `images`.
- `seoTags` (with hreflang), `sitemapXml`, `rssXml`, `videoEmbedUrl` (YouTube, Vimeo),
  `validateMenu`.
