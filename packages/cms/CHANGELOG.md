# @rawasi/cms

## 0.38.0

### Patch Changes

- @rawasi/shared@0.38.0

## 0.37.0

### Patch Changes

- @rawasi/shared@0.37.0

## 0.36.0

### Minor Changes

- 6dffddc: The site's footer shows a place on Google Maps, pictures and licences, and the media library takes SVG files safely.
  
  - `cleanSvg` and `isSvg` (`@rawasi/server`): an SVG written again with only what draws, so no script, event, link or outside address is left in it; a file no browser reads is refused (`SvgUnreadableError`). The media library stores what it returns (`SVG_UNREADABLE` otherwise).
  - `mapAddressIn`, `isMapAddress`, `mapOf`, `drawnAt` and `mapIn` (`@rawasi/cms`): a place from a share link or the code of «Embed a map», its link and the map to draw.
  - The footer's builder has three more items: a map (a short link is followed once, never to a private address), pictures each with its link, and licences with their number, mark and where a visitor checks them. A file the footer shows is not deleted.
- d82d7b6: Forms the staff build, and sections that name a record.
  
  - **Forms** («النماذج», `cms-forms`): questions of ten kinds in Arabic and English, put in order by dragging, with what the visitor reads once sent and who is emailed. A page's request form section shows one in place of the site's own three, and so may the contact page («خيارات الموقع»). The API checks each answer (`POST /site/forms/:id`), keeps them with the message under the words they were asked in, and filters messages by form. A form a page shows is not deleted (`CMS_IN_USE`).
  - **`pick` fields** (`@rawasi/cms`): a section field that holds a record's id from the list its `from` names. `validateBlocks` checks its shape (`BLOCK_PICK_INVALID`), `picksOf(blocks, catalog)` gives each with its list and place. **`SectionFieldKind` and `BlockErrorCode` have a new member:** a `switch` or a `Record` over all of them needs its line.
  - In a project made before: a message has `form` and `answers`, a public page has `forms`, the site's options have `contact.formId`. What was there works as it did; nobody holds `cms-forms` until a role is given it.

### Patch Changes

- @rawasi/shared@0.36.0

## 0.35.0

### Minor Changes

- dbb53c5: A section's field may be a day: the kind `date` (`YYYY-MM-DD`, checked as a real day: `BLOCK_DATE_INVALID`), for an offer's last day or an event.
- 1e12ed9: A site's links, for the API, the admin and the site: `readLink` and `writeLink` between an address and what it opens (a page, a part of this page, WhatsApp, a call, an email, elsewhere), `linksOf(blocks, catalogue)` for every link of a body with its place, `sitePathOf` and `sitePathsOf` for the pages they lead to, and the site's own contacts as addresses (`SITE_CONTACTS`: `/whatsapp`, `/call`, `/email`) that `contactHref` turns into what the settings hold, so a number is changed once for every button.

### Patch Changes

- Updated dependencies [dbb53c5]
- Updated dependencies [ea0e800]
  - @rawasi/shared@0.35.0

## 0.34.0

### Patch Changes

- Updated dependencies [73f426c]
  - @rawasi/shared@0.34.0

## 0.33.0

### Patch Changes

- Updated dependencies [3ded8b3]
- Updated dependencies [3ded8b3]
  - @rawasi/shared@0.33.0

## 0.32.1

### Patch Changes

- @rawasi/shared@0.32.1

## 0.32.0

### Minor Changes

- 3955517: A new admin for every project, pages built by drag and drop, the identity from the admin, and people
  stay signed in.
  
  - The starter's web app has a new frame: a menu that folds by subject (to icons on a wide screen, a drawer on a phone), a search over every page (⌘K), a light and a dark look, and a home page of cards each person arranges: what waits for them, the counts, quick actions, and with the CMS the site's visits by day (`GET /cms/visits`; two counts a day, nothing about the visitor).
  - `pnpm brand '#0f766e'` writes all the apps' colours from the project's one, light and dark, each pair readable.
  - `@rawasi/http`: a refresh that meets no network, a 429 or a 5xx no longer ends the session: the request fails with that error (`HttpError.isTemporary`) and the session is kept. Only a refusal, or `null`, signs the person out.
  - `@rawasi/nest-auth`: `RefreshTokens` takes `overlapSeconds`: for that long a spent token still works, for a browser that never got the answer to its refresh (a page loaded again at once). Default 0, as before; the starter sets 30.
  - The starter's `POST /auth/refresh` has the API's usual rate limit, not sign-in's ten a minute, which a whole office shared.
  - `@rawasi/make`: `make:page` adds its link to `apps/web/src/layout/links.ts`, or to `Sidebar.tsx` in a project made before it.
  - Pages are built from sections, by drag and drop, on the site itself: films that change with the scroll, numbers, cards, steps, plans and more, each with its look and when it shows, and a version for phones (a tall film, shorter words) where it differs. A project's own section is a description in the API and a component in the site.
  - The identity from the admin («الهوية»): colours, logos, fonts, corners, the header (its links' place, spacing and size, a «More» menu for what does not fit, long lists in columns) and the footer (rows split as chosen, items dragged between their parts, opening hours, words and a button among them, contact details written in place), tried on the site before a save and worn by the admin too. Menu links may have icons.
  - Search from the admin («الظهور في البحث»): a score and what each page lacks, Google and WhatsApp previews, `noindex`, schema.org data (with a local business's hours and place), ownership codes and analytics, pictures in the sitemap, large previews in Google, and IndexNow announcing each page published or changed. The media library takes films (MP4, WebM).
  - `@rawasi/cms`: `section` blocks (`sectionCatalog`, `newSection`, `liveBlocks`, the core sections, `phone` versions with `phoneData`/`hasPhone`), `seoChecks`/`seoScore`, `structuredData`/`jsonLd` (with `business`, `LOCAL_TYPES`, `pointOfMapLink`), `max-image-preview:large` in `seoTags`, `images` in `sitemapXml`, `pageTitle` patterns, an optional `icon` on menu items. `validateBlocks` takes a catalogue and, without one, knows the core sections.
  - `@rawasi/storage`: `getRange` on the drivers, for films browsers ask for in parts.

### Patch Changes

- @rawasi/shared@0.32.0

## 0.31.0

### Patch Changes

- Updated dependencies [b407afd]
  - @rawasi/shared@0.31.0

## 0.30.0

### Patch Changes

- Updated dependencies [85167cc]
  - @rawasi/shared@0.30.0

## 0.29.0

### Patch Changes

- Updated dependencies [ad5c23e]
- Updated dependencies [1e4c12c]
  - @rawasi/shared@0.29.0

## 0.28.0

### Patch Changes

- @rawasi/shared@0.28.0

## 0.27.0

### Patch Changes

- @rawasi/shared@0.27.0

## 0.26.0

### Patch Changes

- 30ad3f9: `rawasi ai:install` / `ai:update [--check]`: what AI coding tools read in a project, each in its
  own format (Claude Code: a marked block in CLAUDE.md and skills in `.claude/skills` for the
  features the project has; AGENTS.md beside each CLAUDE.md; Cursor's `.cursor/rules`; Copilot's
  instructions), from the project's CLAUDE.md files and the guidelines of the @rawasi packages
  installed, at their versions. What the project wrote itself is never touched. create-rawasi asks
  which tools (`--ai`) and writes them once installed; the starter has `pnpm ai:update`.
  
  Each package now ships `ai/guidelines.md`: how it is meant to be used, for an AI coding tool.
- Updated dependencies [30ad3f9]
  - @rawasi/shared@0.26.0

## 0.25.0

### Patch Changes

- @rawasi/shared@0.25.0

## 0.24.0

### Patch Changes

- @rawasi/shared@0.24.0

## 0.23.0

### Patch Changes

- @rawasi/shared@0.23.0

## 0.22.0

### Patch Changes

- @rawasi/shared@0.22.0

## 0.21.0

### Patch Changes

- @rawasi/shared@0.21.0

## 0.20.0

### Patch Changes

- @rawasi/shared@0.20.0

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

### Patch Changes

- Updated dependencies [b5ebdd1]
- Updated dependencies [2d5849a]
  - @rawasi/shared@0.19.0
