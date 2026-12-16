# create-rawasi

Starts a new Rawasi project: a pnpm monorepo with an API, a web app and a phone app where sign-in,
people, roles, permissions and the account basics (invitations, password resets, two-step sign-in,
signed-in devices) already work end to end.

```bash
npm create rawasi@latest acme -- --title "أكمي"
cd acme && pnpm install
docker compose up -d                     # PostgreSQL, and Mailpit for emails
cp apps/api/.env.example apps/api/.env   # JWT_SECRET, ENCRYPTION_KEYS, ADMIN_*
pnpm db:migrate && pnpm db:seed
pnpm dev:api                             # http://localhost:3000/docs
pnpm dev:web                             # http://localhost:5173
pnpm dev:site                            # http://localhost:5174, the public site
pnpm dev:mobile                          # Expo
```

`--name` sets the root package's name (default: the folder's); its scope names the project's own
packages (`acme` → `@acme/api`, `@acme/web`, `@acme/mobile`, `@acme/shared`). `--title` is the
name the apps show. The phone app's slug and store identifier (`sa.acme.app`) come from the name:
change the identifier to yours before the first store build.

## What you get

```
apps/api       NestJS 12 + Prisma: rotating refresh tokens bound to signed-in devices (one ended
               from another device stops at once), people, roles and the permission catalog
               (fail-closed on every route), invitations by email, password resets by a code to
               the email or the mobile (SMTP or Resend; Unifonic, 4Jawaly, Taqnyat or Msegat),
               two-step sign-in (TOTP, sealed secrets, recovery codes), the CMS (pages and posts
               in blocks with revisions and scheduled publishing, categories, media on disk or S3,
               menus, settings, redirects, contact messages, the public /site routes), health
               checks, Swagger, rate limits, Arabic errors, Docker, unit and e2e tests
apps/web       React + Vite + Tailwind: sign-in (with the code step), a forgotten password,
               joining from an invitation, my account (password, two-step sign-in, devices),
               people (search, status, paging, add, invite, change, stop, delete), roles with the
               permission picker, the CMS under «الموقع» (a block editor, publishing, history,
               preview, the media library, menus, settings, messages); component and Playwright
               tests
apps/site      the public site: server-rendered (React Router), Arabic at the root and English
               under /en, home, pages, the blog, search, contact, sitemap, RSS, SEO tags; a simple
               design to restyle
apps/mobile    Expo (iOS and Android), right to left: sign-in (with the code step), a forgotten
               password, home, people with a role picker, my account (password, two-step sign-in
               opened in the authenticator app, devices); jest tests and the bundles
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
