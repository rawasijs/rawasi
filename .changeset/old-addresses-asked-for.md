---
'create-rawasi': minor
'@rawasi/make': patch
---

The addresses visitors asked for in vain, each a press away from a redirect.

- «عناوين طُلبت ولم توجد», from the redirects page (`GET /cms/missing-paths`, with `cms-redirects`): what visitors asked for and the site does not have, the most asked for first, with the page that led there. «حوّله» starts a redirect from it, and saving one takes it off the list.
- The site tells the API (`POST /site/missing`) of an address no page, post or redirect answers. Nothing is kept about who asked; what robots try is not counted; the list holds 2000 at most, the least asked for making room; and the nightly job `prune-missing-paths` forgets one nobody asked for in 90 days.
