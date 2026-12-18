A site's content rules, shared by the API, the admin and the public site.

- Bodies are blocks: check them with `validateBlocks` (each problem with its path), show them with
  `blocksToHtml` (escaped), `blocksToText`, `excerptOf`, `readingMinutes`, `outlineOf`.
- Inline text is `**bold**`, `*italic*`, `[link](/x)` through `parseInline`; links go through
  `safeHref` (never `javascript:`).
- Slugs: `slugify` (Arabic-aware), `nextFreeSlug`, `isSlug`.
- Publishing: `publishState`, `isLive` (a future `publishedAt` is scheduled).
- `seoTags` (with hreflang), `sitemapXml`, `rssXml`, `videoEmbedUrl` (YouTube, Vimeo),
  `validateMenu`.
