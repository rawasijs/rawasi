# @rawasi/server

## 0.37.0

No changes in this release.

## 0.36.0

### Minor Changes

- 6dffddc: The site's footer shows a place on Google Maps, pictures and licences, and the media library takes SVG files safely.
  
  - `cleanSvg` and `isSvg` (`@rawasi/server`): an SVG written again with only what draws, so no script, event, link or outside address is left in it; a file no browser reads is refused (`SvgUnreadableError`). The media library stores what it returns (`SVG_UNREADABLE` otherwise).
  - `mapAddressIn`, `isMapAddress`, `mapOf`, `drawnAt` and `mapIn` (`@rawasi/cms`): a place from a share link or the code of «Embed a map», its link and the map to draw.
  - The footer's builder has three more items: a map (a short link is followed once, never to a private address), pictures each with its link, and licences with their number, mark and where a visitor checks them. A file the footer shows is not deleted.

## 0.35.0

### Minor Changes

- 389ada2: Which visitor a site's own server calls for: `visitorHeaders(request, key)` on the site and `visitorOf(req, key)` in the API, with a key the two servers share, so a rate limit counts each visitor instead of the whole site, and an address kept as evidence is the visitor's. Without the key the headers are ignored: nobody names another address for themselves. `namedVisitor` answers null when the site named no one.

## 0.34.0

No changes in this release.

## 0.33.0

No changes in this release.

## 0.32.1

No changes in this release.

## 0.32.0

No changes in this release.

## 0.31.0

No changes in this release.

## 0.30.0

### Minor Changes

- 85167cc: Arabic order, counts and cuts, and Arabic download names.
  
  - `@rawasi/shared`:
    - `compareArabic` (9 before 10, «أحمد» beside «احمد», Arabic before Latin) and `ARABIC_COLLATION_SQL`, the `rawasi_ar` collation for Postgres.
    - `arabicPlural` and `formatCount` («3 أيام», «11 يومًا») without Intl.PluralRules, which Hermes lacks.
    - `truncateText`, which never parts a letter from its tashkeel or splits an emoji.
  - `@rawasi/server`: `contentDisposition`, moved down from `@rawasi/storage` (which re-exports it).
  - `@rawasi/make`:
    - A module's `string` columns sort with `rawasi_ar`.
    - Its migration creates the collation and the search function itself (both safe to repeat), so a project started before them still migrates.
  - The starter:
    - Account, role, organization, team, category and title columns sort with `rawasi_ar`.
    - The invoice downloads use `contentDisposition`.

## 0.29.0

No changes in this release.

## 0.28.0

No changes in this release.

## 0.27.0

No changes in this release.

## 0.26.0

### Patch Changes

- 30ad3f9: `rawasi ai:install` / `ai:update [--check]`: what AI coding tools read in a project, each in its
  own format (Claude Code: a marked block in CLAUDE.md and skills in `.claude/skills` for the
  features the project has; AGENTS.md beside each CLAUDE.md; Cursor's `.cursor/rules`; Copilot's
  instructions), from the project's CLAUDE.md files and the guidelines of the @rawasi packages
  installed, at their versions. What the project wrote itself is never touched. create-rawasi asks
  which tools (`--ai`) and writes them once installed; the starter has `pnpm ai:update`.
  
  Each package now ships `ai/guidelines.md`: how it is meant to be used, for an AI coding tool.

## 0.25.0

No changes in this release.

## 0.24.0

No changes in this release.

## 0.23.0

No changes in this release.

## 0.22.0

No changes in this release.

## 0.21.0

No changes in this release.

## 0.20.0

No changes in this release.

## 0.19.0

### Minor Changes

- 8ac78a6: A CMS: the site's content managed from the admin, served to a public site that search engines
  and link previews read.
  
  New package `@rawasi/cms`, pure, for the API, the admin and the site alike: content blocks
  (heading, paragraph, list, quote, image, video, button, divider, FAQ) checked by
  `validateBlocks` with each problem's path, written to text (`blocksToText`, `excerptOf`,
  `readingMinutes`, `outlineOf`) and to escaped HTML (`blocksToHtml`); inline `**bold**`,
  `*italic*` and `[links](/x)` (`parseInline`, `inlineToHtml`, `safeHref`: never `javascript:`);
  Arabic-aware slugs (`slugify`, `isSlug`, `nextFreeSlug`); publishing with scheduling
  (`publishState`, `isLive`); YouTube and Vimeo embeds (`videoEmbedUrl`); menus
  (`validateMenu`, `isActiveHref`); SEO tags with hreflang (`seoTags`); `sitemapXml` and `rssXml`.
  
  `@rawasi/server`: `imageSize(bytes)` reads a JPEG's (its EXIF turn included), PNG's, GIF's or
  WebP's width and height from its header.
  
  The starter (`create-rawasi`) gets the CMS in three places:
  
  - The API (`modules/cms`): pages and posts (drafts, publishing now or at a time ahead with
    `publish` as a permission of its own, a revision kept at every save and restorable, a save
    from an older version refused, translations linked between Arabic and English, an old address
    of a published entry leading to its new one), post categories and tags, a media library
    (images and PDFs checked by their bytes, sized, kept on a disk or in any S3-compatible bucket,
    a file in use never deleted), header and footer menus per language, the site's settings,
    redirects, and contact messages emailed to the site's address in the background. The public
    site's routes under `/site`: no sign-in, published content only, search that matches Arabic
    spellings, the sitemap's and the feed's data, previews of drafts by a signed link.
    `pnpm db:seed` makes a first site (home, about and privacy pages, a post, menus) once.
  - The admin (`apps/web`): a «الموقع» group with pages and posts (a block editor with
    formatting buttons, publishing and scheduling, history, preview), categories, the media
    library (upload by button or drop), menus, settings, messages and redirects.
  - The public site (`apps/site`, new): server-rendered with React Router, Arabic at the root and
    English under `/en`, a simple design to make your own: home, pages, the blog with categories
    and tags, posts, search, the contact form, previews, sitemap, RSS and robots.txt, SEO and
    link-preview tags on every page. It is one of the apps `create-rawasi` asks about (`--apps`
    takes `site`; `all` includes it); a project without it keeps the API's CMS and its admin.
  
  New environment variables in the API: `SITE_URL`, `MEDIA_BASE_URL`, `MEDIA_MAX_MB`,
  `STORAGE_DRIVER` (`local` or `s3`), `STORAGE_DIR`, `S3_*`. In production the API refuses
  `STORAGE_DRIVER=memory` and a `SITE_URL` or `MEDIA_BASE_URL` on localhost.

## 0.18.0

No changes in this release.

## 0.17.0

No changes in this release.

## 0.16.0

### Minor Changes

- First release as Rawasi, public on npm under the MIT license.
  
  **Breaking, for projects that used these packages before:** the packages are `@rawasi/*`; the
  starter's CLI is `create-rawasi` (`npm create rawasi@latest my-app`); the generator's command is
  `rawasi` (`pnpm rawasi make:module …`, `make:page`, `make:job`, `remove:module`, `vendor`), and
  the marker comments it writes at are `// rawasi:…`. Rename the imports, the scripts and the marker
  comments to move a project over.
  
  Installs need no registry token or `.npmrc`: the starter's Dockerfile and CI no longer take one,
  and `rawasi vendor` stays for keeping the packages in a repository instead.
