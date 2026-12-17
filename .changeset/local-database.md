---
'create-rawasi': minor
'@rawasi/make': minor
---

A project runs on its own PostgreSQL by default, with no Docker and nothing to install.

- `create-rawasi --db embedded` (the new default; `docker` and `local` stay): the `embedded-postgres` package brings PostgreSQL 16 with `pnpm install`, `pnpm db:setup` creates it in `.data/postgres`, `pnpm dev` starts it first, `pnpm db:stop` stops it. It listens on 127.0.0.1 only.
- `rawasi db start | stop | status` (@rawasi/make): runs it in the background from `DATABASE_URL` in `apps/api/.env` (its port, user, password and database), creating it the first time; as root it runs as the `postgres` user.
- The CLI gives the database a free port when the starter's is taken (the project's own, or Docker's PostgreSQL and Mailpit), checks Node 22.12, offers to install pnpm when it is missing, waits for Docker to start instead of skipping, warns when the apps' ports are taken, and once the database is set up offers to start the project and opens the web app.
- The starter's API prints emails and SMS codes in its terminal with `EMAIL_DRIVER=console` and `SMS_DRIVER=console` (the default in development now; both refused in production), so invitations and resets work with no mail catcher.
- The phone app reaches the API on the computer running Expo, at the address it loaded from, when `EXPO_PUBLIC_API_URL` is not set: a phone on the same Wi-Fi works with nothing to configure.
