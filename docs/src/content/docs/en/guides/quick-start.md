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
- **Where the database runs:** **in Docker** (PostgreSQL, and Mailpit to read the emails the API
  sends; nothing else to install), or **your own PostgreSQL** (on your machine or a server: it asks
  for its address, `postgresql://user:password@host:5432/acme`).
- **Install the packages now** (`pnpm install`), then **set up the database now**: with Docker it
  starts the containers, then makes the tables and the first administrator.
- **Start a git repository** with a first commit.

It writes `apps/api/.env` with fresh secrets (`JWT_SECRET`, `ENCRYPTION_KEYS`) and the first
administrator's password, printed once at the end.

Every answer has an option, so a script or CI asks nothing:

```bash
npm create rawasi@latest acme -- --apps api,web --title "Acme" --yes
npm create rawasi@latest acme -- --database-url postgresql://postgres:postgres@localhost:5432/acme --yes
```

`--yes` turns on `--install`, `--setup` and `--git` (`--no-setup` and the like turn one off).
`--db docker` is the default; `--database-url` means your own PostgreSQL. `--name` sets the root
package's name instead of the folder's. The phone app's store identifier (`sa.acme.app`) comes
from the name: change it in `apps/mobile/app.json` before your first store build, it never
changes after that.

## Run it

```bash
cd acme
pnpm db:setup        # once: the database, its tables, the first administrator
pnpm dev             # the API (:3000/docs), the web app (:5173) and the site (:5174) together
pnpm dev:mobile      # the phone app (Expo), in a second terminal
```

`pnpm db:setup` is safe to run again: it skips what is done. With Docker it starts PostgreSQL and
Mailpit first (emails at http://localhost:8025), and `pnpm dev` starts them too if they are
stopped. With your own PostgreSQL it uses `DATABASE_URL` in `apps/api/.env`, and makes the
database if it is not there. Emails then wait for an SMTP server or Resend (`EMAIL_DRIVER`,
`SMTP_*` or `RESEND_API_KEY` in the same file).

Sign in to the web app with the administrator's email and password: your organization, its people,
roles and teams, and «Run the app» for every organization and account
([Organizations and teams](/rawasi/en/guides/organizations/)) already work, and so do the account
basics:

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
