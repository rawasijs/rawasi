# @rawasi/nest-auth

## 0.38.0

### Patch Changes

- Updated dependencies [77b14f8]
  - @rawasi/server@0.38.0
  - @rawasi/nest-common@0.38.0
  - @rawasi/shared@0.38.0

## 0.37.0

### Patch Changes

- @rawasi/nest-common@0.37.0
  - @rawasi/server@0.37.0
  - @rawasi/shared@0.37.0

## 0.36.0

### Patch Changes

- Updated dependencies [3030723]
- Updated dependencies [6dffddc]
  - @rawasi/nest-common@0.36.0
  - @rawasi/server@0.36.0
  - @rawasi/shared@0.36.0

## 0.35.0

### Patch Changes

- Updated dependencies [dbb53c5]
- Updated dependencies [ea0e800]
- Updated dependencies [389ada2]
  - @rawasi/shared@0.35.0
  - @rawasi/nest-common@0.35.0
  - @rawasi/server@0.35.0

## 0.34.0

### Patch Changes

- Updated dependencies [73f426c]
  - @rawasi/shared@0.34.0
  - @rawasi/nest-common@0.34.0
  - @rawasi/server@0.34.0

## 0.33.0

### Patch Changes

- Updated dependencies [3ded8b3]
- Updated dependencies [3ded8b3]
  - @rawasi/shared@0.33.0
  - @rawasi/nest-common@0.33.0
  - @rawasi/server@0.33.0

## 0.32.1

### Patch Changes

- @rawasi/nest-common@0.32.1
  - @rawasi/server@0.32.1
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

- @rawasi/nest-common@0.32.0
  - @rawasi/server@0.32.0
  - @rawasi/shared@0.32.0

## 0.31.0

### Patch Changes

- Updated dependencies [b407afd]
  - @rawasi/shared@0.31.0
  - @rawasi/nest-common@0.31.0
  - @rawasi/server@0.31.0

## 0.30.0

### Patch Changes

- Updated dependencies [85167cc]
  - @rawasi/shared@0.30.0
  - @rawasi/server@0.30.0
  - @rawasi/nest-common@0.30.0

## 0.29.0

### Patch Changes

- Updated dependencies [ad5c23e]
- Updated dependencies [1e4c12c]
  - @rawasi/shared@0.29.0
  - @rawasi/nest-common@0.29.0
  - @rawasi/server@0.29.0

## 0.28.0

### Patch Changes

- @rawasi/nest-common@0.28.0
  - @rawasi/server@0.28.0
  - @rawasi/shared@0.28.0

## 0.27.0

### Patch Changes

- @rawasi/nest-common@0.27.0
  - @rawasi/server@0.27.0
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
  - @rawasi/server@0.26.0
  - @rawasi/nest-common@0.26.0

## 0.25.0

### Patch Changes

- @rawasi/nest-common@0.25.0
  - @rawasi/server@0.25.0
  - @rawasi/shared@0.25.0

## 0.24.0

### Patch Changes

- @rawasi/nest-common@0.24.0
  - @rawasi/server@0.24.0
  - @rawasi/shared@0.24.0

## 0.23.0

### Patch Changes

- @rawasi/nest-common@0.23.0
  - @rawasi/server@0.23.0
  - @rawasi/shared@0.23.0

## 0.22.0

### Patch Changes

- @rawasi/nest-common@0.22.0
  - @rawasi/server@0.22.0
  - @rawasi/shared@0.22.0

## 0.21.0

### Patch Changes

- @rawasi/nest-common@0.21.0
  - @rawasi/server@0.21.0
  - @rawasi/shared@0.21.0

## 0.20.0

### Patch Changes

- @rawasi/nest-common@0.20.0
  - @rawasi/server@0.20.0
  - @rawasi/shared@0.20.0

## 0.19.0

### Patch Changes

- Updated dependencies [8ac78a6]
- Updated dependencies [b5ebdd1]
- Updated dependencies [2d5849a]
  - @rawasi/server@0.19.0
  - @rawasi/shared@0.19.0
  - @rawasi/nest-common@0.19.0

## 0.18.0

### Patch Changes

- @rawasi/nest-common@0.18.0
  - @rawasi/server@0.18.0
  - @rawasi/shared@0.18.0

## 0.17.0

### Patch Changes

- @rawasi/nest-common@0.17.0
  - @rawasi/server@0.17.0
  - @rawasi/shared@0.17.0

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

### Patch Changes

- Updated dependencies
  - @rawasi/nest-common@0.16.0
  - @rawasi/server@0.16.0
  - @rawasi/shared@0.16.0
