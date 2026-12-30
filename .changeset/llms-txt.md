---
'create-rawasi': minor
---

`/llms.txt`: what AI assistants read about the site.

- The site writes it from what is published: its name and description, each page with its line (a folder's pages under the folder's name), the blog and the contact page while they are open, and how to reach its people. It is in English when the site has pages in it, else in Arabic, and is a 404 while the site is hidden from search engines or closed to AI robots (`site.seo.hideSite`, `blockAi`).
- `GET /site/pages?locale=` answers the published pages of a language by name, but the home page and those kept out of search.
