# create-rawasi

Starts a new Rawasi project: a pnpm monorepo with an API, a web app and a phone app where sign-in,
people, roles and permissions already work end to end.

```bash
npm create rawasi@latest acme -- --title "أكمي"
cd acme && pnpm install
docker compose up -d                     # PostgreSQL for the API
cp apps/api/.env.example apps/api/.env   # JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
pnpm db:migrate && pnpm db:seed
pnpm dev:api                             # http://localhost:3000/docs
pnpm dev:web                             # http://localhost:5173
pnpm dev:mobile                          # Expo
```

`--name` sets the root package's name (default: the folder's); its scope names the project's own
packages (`acme` → `@acme/api`, `@acme/web`, `@acme/mobile`, `@acme/shared`). `--title` is the
name the apps show. The phone app's slug and store identifier (`sa.acme.app`) come from the name:
change the identifier to yours before the first store build.

## What you get

```
apps/api       NestJS 12 + Prisma: rotating refresh tokens, people, roles and the permission
               catalog (fail-closed on every route), health checks, Swagger, rate limits, Arabic
               errors, Docker, unit and e2e tests; openapi.json checked against the code
apps/web       React + Vite + Tailwind: sign-in, home, people (search, status, paging, add, change,
               stop, delete), roles with the permission picker; component and Playwright tests
apps/mobile    Expo (iOS and Android), right to left: sign-in, home, people with a role picker,
               more; jest tests and the Android and iOS bundles in verify
packages/      api-types (generated from openapi.json), api-client (one function per route, the
               session, the token refresh), shared, strings (Arabic), tokens (colours, fonts, icons)
```

`pnpm verify` at its root checks all of it; CI runs it and the web app's browser tests against
the real API. Every feature then starts from the generators: see
[`@rawasi/make`](https://github.com/rawasijs/rawasi/tree/main/packages/make).

## Packages in the repository instead of npm

To keep the `@rawasi` packages in the project (a fork of Rawasi, or no network for them), pack
them from a built checkout of the repository: `npm create rawasi@latest acme -- --vendor ../rawasi`, or
`pnpm rawasi vendor --from ../rawasi` in an existing project (again to update; `--off` to go back
to npm).

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
