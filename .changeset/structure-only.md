---
'create-rawasi': minor
'@rawasi/make': minor
---

A project can start with its structure only, and `create-rawasi` asks what it starts with.

- Accounts are a feature too: sign-in, sessions, password resets, two-step sign-in, the app's staff and their roles, and the permission every route names. Without them (`--features none`) the project is its structure: the apps, the API with its pipeline (settings, database, health, the document, jobs, emails, errors, the rate limit), the shared packages and their tests; its routes are open, its schema has no table, and there is no secret to make and no administrator to seed. Organizations and the site's content need accounts.
- The first question about features is what the project starts with: everything (the default), accounts only, the structure only, or feature by feature.
- `make:module`, `make:page` and `remove:module` refuse a project without accounts, saying so: a module's routes and screens each name a permission.
- A marker block may sit inside another (an organizations line inside an accounts block): its lines stay only while both features do.
- The rate limit is AppModule's own guard, first of every route's guards, so it works with or without accounts.
- Without accounts, `apps/api/openapi.json` keeps only the health routes and `packages/api-types` writes `schemas: never`, as openapi-typescript does.
