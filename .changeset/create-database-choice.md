---
'create-rawasi': minor
---

`create-rawasi` asks where the database runs: in Docker (PostgreSQL and Mailpit, the default) or
your own PostgreSQL at the address you give (`--db docker|local`, `--database-url`). It always
writes `apps/api/.env` with fresh secrets (`--no-env` to skip), and after installing it can set up
the database at once (`--setup`, on with `--yes`). The starter gains `pnpm db:setup` (the
containers with Docker, the Prisma client, the migrations and the seed; safe to run again) and
`pnpm dev` (the API, the web app and the site together), written for the apps and the database
chosen. The library gains `database` on `createApp`, `values` on `prepareEnv`, `isDatabaseUrl` and
`defaultDatabaseUrl`; `nextSteps` takes `database` and `ready` in place of `envReady`.

Fixed: the starter's API refused to start from its own `.env.example` (`API_URL=`, `S3_ENDPOINT=`
and `PAYMENT_WEBHOOK_SECRET=` left empty); an empty value now counts as not set.
