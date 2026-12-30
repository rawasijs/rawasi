---
'create-rawasi': minor
'@rawasi/make': patch
---

Pages in folders: `/services/<slug>`.

- A page has a `folder` («المجلد» in its settings): a slug, never one of the site's own addresses. Its slug stays its own in its language, so a page that enters a folder or leaves one is still opened by every link to it, and its address before answers 301 to the one it has.
- An address is made in one place, the API's `sitePath`, and answered as `path` with pages and posts, their translations, search results and sitemap entries, and in `CMS_MOVED`'s `meta`. The site and the admin link to that `path`; `sitePaths.page` takes the folder too. The site has the route `/:folder/:slug`, in both languages.
- In a project that has the CMS already, `entryLanguages(entry)`, `pathOf(entry)` and `missing(error, { client, request, url })` no longer take the kind or the language.
