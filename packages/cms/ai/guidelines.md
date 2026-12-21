A site's content rules, shared by the API, the admin and the public site.

- Bodies are blocks: check them with `validateBlocks` (each problem with its path), show them with
  `blocksToHtml` (escaped), `blocksToText`, `excerptOf`, `readingMinutes`, `outlineOf`.
- A page's full-width parts are `section` blocks: describe a type with `sectionCatalog` and pass the
  catalogue to `validateBlocks`, `blocksToText` and `excerptOf`; show `liveBlocks(blocks, now)` only. Phones show `phoneData(block)` (`block.phone` holds only what
  differs: words, links, files).
- Inline text is `**bold**`, `*italic*`, `[link](/x)` through `parseInline`; links go through
  `safeHref` (never `javascript:`).
- Slugs: `slugify` (Arabic-aware), `nextFreeSlug`, `isSlug`.
- Publishing: `publishState`, `isLive` (a future `publishedAt` is scheduled).
- `seoChecks`, `seoScore` (the admin and the API judge a page by the same rules), `structuredData`
  (a local business's hours and place with `business`; `pointOfMapLink` reads a maps link).
- `seoTags` says `max-image-preview:large` for every page that may be found; `sitemapXml` takes
  each page's `images`.
- `seoTags` (with hreflang), `sitemapXml`, `rssXml`, `videoEmbedUrl` (YouTube, Vimeo),
  `validateMenu`.
