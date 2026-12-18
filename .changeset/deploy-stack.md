---
'create-rawasi': minor
---

The starter carries a production stack in `deploy/`: PostgreSQL, Redis, the API (its migrations
and seed run first, every time), the web app's files, the public site, and Caddy in front with
HTTPS from Let's Encrypt. `pnpm prod:init` asks the domains and how emails go out and writes
`deploy/.env` with fresh secrets; `pnpm prod:up` builds and starts it, again to deploy a new
version; `pnpm prod:logs`. The web app has its own Dockerfile. A project made without the web app
or the site gets the stack without their services, domains and routes (`rawasi:app` blocks,
`settleApps`).
