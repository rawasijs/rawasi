---
'@rawasi/cms': minor
'@rawasi/storage': minor
'@rawasi/http': minor
'@rawasi/nest-auth': minor
'@rawasi/make': minor
'create-rawasi': minor
---

A new admin for every project, pages built by drag and drop, the identity from the admin, and people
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
