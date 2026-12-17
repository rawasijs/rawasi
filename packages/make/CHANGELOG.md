# @rawasi/make

## 0.21.0

### Minor Changes

- 3b9bcc3: A project runs on its own PostgreSQL by default, with no Docker and nothing to install.
  
  - `create-rawasi --db embedded` (the new default; `docker` and `local` stay): the `embedded-postgres` package brings PostgreSQL 16 with `pnpm install`, `pnpm db:setup` creates it in `.data/postgres`, `pnpm dev` starts it first, `pnpm db:stop` stops it. It listens on 127.0.0.1 only.
  - `rawasi db start | stop | status` (@rawasi/make): runs it in the background from `DATABASE_URL` in `apps/api/.env` (its port, user, password and database), creating it the first time; as root it runs as the `postgres` user.
  - The CLI gives the database a free port when the starter's is taken (the project's own, or Docker's PostgreSQL and Mailpit), checks Node 22.12, offers to install pnpm when it is missing, waits for Docker to start instead of skipping, warns when the apps' ports are taken, and once the database is set up offers to start the project and opens the web app.
  - The starter's API prints emails and SMS codes in its terminal with `EMAIL_DRIVER=console` and `SMS_DRIVER=console` (the default in development now; both refused in production), so invitations and resets work with no mail catcher.
  - The phone app reaches the API on the computer running Expo, at the address it loaded from, when `EXPO_PUBLIC_API_URL` is not set: a phone on the same Wi-Fi works with nothing to configure.

## 0.20.0

### Minor Changes

- 89664a4: `make:module` keeps a module's records per organization in a project with organizations (the
  starter from this version): the table gets `organization_id` (cascading with its organization) and
  an index on it with `created_at`, the controller takes `@OrganizationId()`, the service and
  repository take it first, and every query filters by it, so another organization's record is never
  listed, read, changed or deleted. A ref is checked inside the same organization (a person,
  `ref:users`, among its members), the e2e spec acts in the test organization and tries each route
  and one ref from the other organization, and the organization's reverse list is added. Fields
  named `organizationId` or `organization`, and refs to organizations, are refused. A project made
  before organizations gets its modules as before. `remove:module` takes the module's keys off every
  organization's roles too.

## 0.19.0

### Minor Changes

- 5abdb59: `create-rawasi` asks, in a terminal: where the project goes, the name people see, which apps (API +
  web + phone, API + web, API + phone, or the API alone), whether to write `apps/api/.env` with fresh
  secrets and the first administrator's password, to install the packages and to start a git
  repository. Each question has an option for scripts and CI: `--apps`, `--env`, `--install`,
  `--git` and `--yes`; without a terminal and those options it makes the same project as before.
  The library gains `apps` on `createApp`, `parseApps`, `prepareEnv` and `nextSteps`.
  
  `make:page` writes screens only into the apps a project has (`apps/web`, `apps/mobile`, or both),
  and refuses a project with neither.
- b247174: `make:page` picks a person (`ref:users`) among the organization's members: the form's picker reads
  `GET /members/lookup`, which answers with the person's id, now that the starter keeps every account
  under `/platform/users`.

### Patch Changes

- 2a3387e: `make:page` reads the module's own list route (the shortest path ending in its name): a longer
  route that ends with the same name, such as `/subscriptions/mine/invoices` for an `invoices`
  module, no longer stands in for it.

## 0.18.0

No changes in this release.

## 0.17.0

No changes in this release.

## 0.16.0

### Minor Changes

- First release as Rawasi, public on npm under the MIT license.
  
  **Breaking, for projects that used these packages before:** the packages are `@rawasi/*`; the
  starter's CLI is `create-rawasi` (`npm create rawasi@latest my-app`); the generator's command is
  `rawasi` (`pnpm rawasi make:module …`, `make:page`, `make:job`, `remove:module`, `vendor`), and
  the marker comments it writes at are `// rawasi:…`. Rename the imports, the scripts and the marker
  comments to move a project over.
  
  Installs need no registry token or `.npmrc`: the starter's Dockerfile and CI no longer take one,
  and `rawasi vendor` stays for keeping the packages in a repository instead.
