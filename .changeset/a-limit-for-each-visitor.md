---
'create-rawasi': minor
---

The starter's API knows which visitor the site's server calls for: with `SITE_API_KEY`, the same value on both (made by `pnpm prod:init`, required in production), each visitor of the site has a rate limit of their own instead of one shared by all of them. The contact form takes 10 messages a minute from a visitor. `RATE_LIMIT` sets how many requests one address may make a minute (300 as before), and `TRUST_PROXY_HOPS` on the site how many proxies stand in front of it.
