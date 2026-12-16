---
title: Quick start
description: Create a whole project with an API, a web app, a phone app and a public site, and run it on your machine.
---

## What you need

- Node 24 and pnpm 10 (`npm install -g pnpm`).
- PostgreSQL 16: from Docker with one command in the project, or installed on your machine.
- For the phone app: Expo Go on your phone, or an iOS or Android simulator.

## Create the project

```bash
npm create rawasi@latest
```

In a terminal it asks, one question at a time:

- **Where the project goes** (`acme`): the folder, and the scope of the project's packages:
  `@acme/api`, `@acme/web`, `@acme/mobile` and `@acme/shared`.
- **The name people see** in the apps (`Acme`).
- **Which apps:** all four (the API, web, phone and the public site), API + web + phone, API + web +
  site, API + web, API + phone, or the API alone. The API is always there; with no web app, phone
  app or site, the packages only they use do not come either. `make:page` then writes screens only
  into the apps the project has.
- **`apps/api/.env` with fresh secrets:** `JWT_SECRET`, `ENCRYPTION_KEYS` and the first
  administrator's password, printed once at the end.
- **Install the packages now** (`pnpm install`), and **start a git repository** with a first
  commit.

Every answer has an option, so a script or CI asks nothing:

```bash
npm create rawasi@latest acme -- --apps api,web --title "Acme" --yes
```

`--yes` turns on `--env`, `--install` and `--git` (`--no-install` and the like turn one off).
`--name` sets the root package's name instead of the folder's. The phone app's store identifier
(`sa.acme.app`) comes from the name: change it in `apps/mobile/app.json` before your first store
build, it never changes after that.

## Run it

```bash
cd acme
docker compose up -d                       # PostgreSQL, and Mailpit for emails
```

If you did not let it write `apps/api/.env`, copy `apps/api/.env.example` to it and set:

- `JWT_SECRET`: a random string of 32 characters or more, such as the output of
  `openssl rand -base64 48`.
- `ENCRYPTION_KEYS`: the key that seals secrets kept in the database (two-step sign-in's), such as
  the output of `echo "k1:$(openssl rand -base64 32)"`.
- `ADMIN_PASSWORD`: the first administrator's password (their email is `ADMIN_EMAIL`).

Then:

```bash
pnpm db:migrate && pnpm db:seed            # tables, roles, the first administrator and site
pnpm dev:api                               # http://localhost:3000/docs
pnpm dev:web                               # http://localhost:5173 (with the web app)
pnpm dev:mobile                            # Expo (with the phone app)
pnpm dev:site                              # http://localhost:5174 (with the public site)
```

Sign in to the web app with the administrator's email and password: people, roles and permissions
already work, and so do the account basics:

- **Inviting someone by email:** a link where they write their name and choose their password (it
  works once, for seven days).
- **A forgotten password:** a six-digit code to the email or the mobile, once, for a few minutes.
- **Two-step sign-in:** an authenticator app and a QR code, with ten recovery codes for a lost
  phone.
- **Devices:** «حسابي» lists every device signed in, and signs any of them out at once, not when its
  token runs out.
- **Subscription:** «اشتراكي» has the plans, payment on the gateway's page with the card kept, and
  renewals every morning ([the guide](../subscriptions/)). Pick the gateway in `PAYMENT_DRIVER`.
- **The site:** its pages, posts, media and menus are in the «الموقع» group, and the public site
  shows them at http://localhost:5174. See [The CMS and the site](../cms/).

In development, emails land in Mailpit: open http://localhost:8025 to see an invitation's link or a
reset code. Text messages need a provider (`SMS_DRIVER`: Unifonic, 4Jawaly, Taqnyat or Msegat).

:::tip[The phone app on a real phone]
A phone can't reach your computer's `localhost`. Copy `apps/mobile/.env.example` to
`apps/mobile/.env` and set your computer's address on the network:
`EXPO_PUBLIC_API_URL=http://192.168.x.x:3000/api/v1`.
:::

## Check everything

```bash
pnpm verify
```

It checks the formatting, then every app and package: types, lint, tests and builds.

:::caution[A database for the tests]
The API's end-to-end tests empty the database you give them before every file. Give them one of
their own, never your development database:

```bash
docker compose exec postgres createdb -U app app_test
DATABASE_URL=postgresql://app:app@127.0.0.1:5432/app_test pnpm verify
```

:::

## Next

Write your first feature with the [generators](../generators/), and get to know the
[project structure](../structure/).
