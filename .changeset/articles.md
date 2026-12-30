---
'create-rawasi': minor
'@rawasi/make': minor
---

Articles that write themselves: the new `articles` feature (`pnpm rawasi add articles`; it needs `cms`).

- **On the days the team picks, or when asked**, the AI model writes a post from the site's pages they pick, a link (a feed or a page) or a list of topics. An idea is written of once. It writes nothing by itself until days are picked.
- **The API checks each article**: figures nobody gave, sentences copied from the source, a post like another, forbidden words, links, length and search details. A person publishes it; in automatic mode only one that passed every check goes out by itself.
- **An outside page's text is data to the model**, whose only tool hands an article over; links that are not to the site's own pages are taken out. A wrong fact in a source is not caught: use sources you trust.
- 75 riyals a month to start with, and 15 articles asked for a day at most. Permissions `cms-articles:view`, `update` and `write`; publishing one needs `cms-posts:publish`.
