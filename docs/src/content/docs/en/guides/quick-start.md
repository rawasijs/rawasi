---
title: Quick start
description: Create a whole project with an API, a web app, a phone app and a public site, and run it on your machine.
---

## What you need

- Node 22.12 or newer (24 recommended) and pnpm 10: when pnpm is missing, the CLI offers to install
  it.
- A database: nothing. PostgreSQL comes inside the project with `pnpm install`, no Docker. If you
  prefer: Docker, or a server installed on your machine, and [MySQL or MariaDB](../databases/) in
  place of PostgreSQL.
- For the phone app: Expo Go on your phone (on the same Wi-Fi), or an iOS or Android simulator.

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
- **What it starts with:** **everything** (the default), **accounts only**, **the structure
  only**, or **let me choose**, feature by feature: **accounts** (sign-in, people, the app's staff
  roles and permissions, password resets and two-step sign-in), **organizations** (each customer an
  organization: its members, roles, invitations and teams, every request acting in one),
  **subscriptions** (plans, paying on the gateway's page, renewals and invoices), the **site's
  content** (pages, posts, media and menus) and **countries and cities** (the world's countries, Saudi
  Arabia's regions, governorates and cities, [there in Arabic](../seed/)). What you leave out brings
  nothing: no API module, no
  tables, no screens, no words, no settings. Without organizations the app is accounts only: what a
  person may do comes from their role in the app, which the app's staff manage under «إدارة
  التطبيق», and `make:module` writes modules whose records are the whole app's. **The structure
  only** has no accounts: the apps, the API with its pipeline (settings, database, health, jobs,
  messages, errors) and the shared packages, its routes open with no sign-in and no permission, and
  `make:module` waits for accounts to be added. Organizations and the site's content need accounts,
  subscriptions need organizations (each one pays for itself) and the public site needs the site's
  content: each stays with what it needs.
- **Which database:** **PostgreSQL** (the default), **MySQL** or **MariaDB**. The project's tables
  and migrations are written for it, and it is the one in CI and production
  ([how](../databases/)).
- **Where it runs:** **inside the project** (for PostgreSQL, the default: a real one that comes with
  `pnpm install`, with no Docker and nothing installed on your machine, its data in
  `.data/postgres`), **in Docker** (with Mailpit to read the emails), or **your own** (on your
  machine or a server: it asks for its address, `postgresql://user:password@host:5432/acme`).
- **Install the packages now** (`pnpm install`, then Prettier lays the code out for your
  project's name), then **set up the database now**: it starts it (inside the project or in
  Docker), then makes the tables and the first administrator. With Docker stopped, it waits for
  you to start it, or puts it off.
- **Start a git repository** with a first commit.

It writes `apps/api/.env`, with accounts with fresh secrets (`JWT_SECRET`, `ENCRYPTION_KEYS`) and
the first administrator's password, printed once at the end. When the database's port is taken on your
machine (another project's, say) it picks a free one and writes it in the settings. Once the
database is set up it offers to **start the project now** and opens the web app in the browser.

Every answer has an option, so a script or CI asks nothing:

```bash
npm create rawasi@latest acme -- --apps api,web --title "Acme" --yes
npm create rawasi@latest acme -- --engine mysql --yes
npm create rawasi@latest acme -- --database-url postgresql://postgres:postgres@localhost:5432/acme --yes
```

`--yes` turns on `--install`, `--setup` and `--git` (`--no-setup` and the like turn one off).
`--features` picks the features: `all` (the default), `none`, or some of them
(`accounts,organizations,billing,cms,marketing,follow-ups,approvals,payment-links,webhooks,places,audit,attachments,spreadsheets,invoicing,notifications,assistant,visitor-chat,articles,whatsapp,connections`); `--features accounts` makes accounts only: no
organizations, subscriptions or site content, and no public site, which shows that content;
`--features accounts,cms`, accounts and the site's content; `--features none`, the structure only.
`--engine` picks the database (`postgresql` by default, `mysql` or `mariadb`), and `--db` where it
runs: `embedded` (inside the project, PostgreSQL's default) or `docker` (the default for MySQL and
MariaDB); `--database-url` means your own. `--name` sets the root package's name instead of the
folder's. The phone app's store identifier (`sa.acme.app`) comes
from the name: change it in `apps/mobile/app.json` before your first store build, it never
changes after that.

## Run it

```bash
cd acme
pnpm db:setup        # once: the database, its tables, the first administrator
pnpm db:demo         # when you want something to look at: made-up people and records in Arabic
pnpm dev             # the database, then the API (:3000/docs), the web app (:5173) and the site (:5174)
pnpm dev:mobile      # the phone app (Expo), in a second terminal
pnpm db:stop         # the project's database, when you are done (its data stays)
```

`pnpm db:setup` is safe to run again: it skips what is done. The project's own database runs in
the background after its first start; `pnpm dev` starts it when it is stopped, and it runs until
`pnpm db:stop` or a restart of the computer. With Docker it starts the database and Mailpit (emails
at http://localhost:8025). With your own server it uses `DATABASE_URL` in `apps/api/.env`, and
makes the database if it is not there.

`pnpm db:demo` fills the project with [made-up data in Arabic](../seed/): the app's staff,
organizations with their members, posts, and records of every module you write. Any of them signs
in with the administrator's password.

Sign in to the web app with the administrator's email and password: your organization, its people,
roles and teams, and «Run the app» for every organization and account
([Organizations and teams](/rawasi/en/guides/organizations/)) already work, and so do the account
basics:

- **Inviting someone by email:** a link where they write their name and choose their password (it
  works once, for seven days).
- **A forgotten password:** a six-digit code to the email or the mobile, once, for a few minutes.
- **Signing in with a fingerprint or a face** (passkeys): each person adds their device under «حسابي» (my
  account), then signs in with no password and no code. They work on the web app's address (`APP_URL`) alone:
  change it, and people add their devices again. The phone app signs in with the password.
- **Two-step sign-in:** an authenticator app and a QR code, with ten recovery codes for a lost
  phone.
- **Arabic and English:** the admin is in Arabic, and in English for whoever chooses it, from the look menu or the
  sign-in page, on their own device: its direction, dates and messages turn with it. What people write stays as
  they wrote it. The phone app is in Arabic.
- **Devices:** «حسابي» lists every device signed in, and signs any of them out at once, not when its
  token runs out.
- **Subscription:** «اشتراكي» has the plans, payment on the gateway's page with the card kept, and
  renewals every morning ([the guide](../subscriptions/)). Pick the gateway in `PAYMENT_DRIVER`.
- **The site:** its pages, posts, media and menus are in the «الموقع» group, and the public site
  shows them at http://localhost:5174. See [The CMS and the site](../cms/).

In development, emails and text messages print in the API's terminal (`EMAIL_DRIVER=console`,
`SMS_DRIVER=console`): an invitation's link or a reset code is there. With Docker, emails land in
Mailpit at http://localhost:8025. To really send them: SMTP or Resend for emails, a provider for
texts (Unifonic, 4Jawaly, Taqnyat or Msegat).

:::tip[The phone app on a real phone]
Nothing to set: in development the app reaches the API on the computer running Expo, at its
address on the network. The phone only needs the same Wi-Fi. For a store build, set
`EXPO_PUBLIC_API_URL` (the API's https address) in `apps/mobile/.env`.
:::

## When something does not start

```bash
pnpm rawasi doctor
```

It checks what the project needs, in the order to fix it: Node and pnpm, the packages,
`apps/api/.env` and its secrets, the database (answering, its migrations applied), the Prisma
client and the apps' ports. Each problem comes with the command that fixes it:

```text
✓ Node           24.1.0
✓ apps/api/.env  its secrets are set
✗ Database       nothing answers at 127.0.0.1:54329 (embedded)
                 → pnpm db:start
```

## Check everything

```bash
pnpm verify
```

It checks the formatting, then every app and package: types, lint, tests and builds.

:::caution[A database for the tests]
The API's end-to-end tests empty the database you give them before every file. Give them one of
their own, never your development database: the same address under another name, made on the first
run (the port is the one in `DATABASE_URL`):

```bash
DATABASE_URL=postgresql://app:app@127.0.0.1:54329/app_test pnpm verify
```

:::

## Add a feature later

A feature you started without comes in whenever you want it, with the ones it needs:

```bash
pnpm rawasi add accounts        # sign-in, people, staff roles and permissions
pnpm rawasi add organizations   # organizations (accounts come with them if missing)
```

It makes the starter twice the way your project was made (without and with the feature) and merges
the difference into your files, keeping your changes: what you and the feature both added at one
place both stays, and lines you both changed are marked `<<<<<<<` for you to choose. Its tables
come after yours, `apps/api/.env` gets the settings it lacks, then the packages are installed.
After it: `pnpm db:setup`, then `pnpm verify`, and `git diff` to see everything that changed.

## Next

Write your first feature with the [generators](../generators/), and get to know the
[project structure](../structure/).
