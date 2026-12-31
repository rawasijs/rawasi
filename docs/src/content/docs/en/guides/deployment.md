---
title: Deployment
description: The API's Docker image, migrations, the web app's files, and the phone app's store builds.
---

## On one server, in three commands

The project carries a production stack in `deploy/`: the database you chose, Redis, the API (its
migrations and seed run before it starts, every time, both safe to repeat), the web app, the public site,
and [Caddy](https://caddyserver.com) in front with HTTPS certificates from Let's Encrypt, renewed
on their own. On a server with Docker (any VPS: 2 GB of memory is enough to build), in the
project's folder:

```bash
pnpm prod:init     # asks the domains and how emails go out; deploy/.env with fresh secrets
pnpm prod:up       # builds and starts it all; again to deploy a new version
pnpm prod:logs     # what it is doing
```

Before `prod:up`, point the domains at the server (an A record) and open ports 80 and 443. The
web app and the API answer on one domain (`app.example.com`, the API under `/api`), the site on
another (`example.com`). `prod:init` prints the first administrator's password once; the rest of
the settings are in `deploy/.env` (never committed). The database, Redis, uploads and certificates
live in Docker volumes, kept across deploys.

### Backups

Every night at three, Riyadh time, the database and the uploaded files are backed up. The last 7 days
are kept, and one for each of the 4 weeks before them; a file that did not change takes no more space.
Once a week the backup is really tried: restored into a database of its own, then dropped.

```bash
pnpm prod:backup                       # one now
pnpm prod:backups                      # what there is
pnpm prod:restore 2027-01-10_030000    # back to one of them
```

`prod:restore` asks before it starts and backs up what is there, then stops the app, restores, and
starts it again. A backup that does not load changes nothing.

**Copy them off the server too.** Backups on the server itself go with it. Put the details of any S3
bucket (AWS, Cloudflare R2, Wasabi and others) in `deploy/.env`, then `pnpm prod:up`:

```bash
BACKUP_S3_PROVIDER=Cloudflare
BACKUP_S3_ENDPOINT=https://<account>.r2.cloudflarestorage.com
BACKUP_S3_BUCKET=acme-backups
BACKUP_S3_ACCESS_KEY_ID=…
BACKUP_S3_SECRET_ACCESS_KEY=…
```

Every backup goes there encrypted with `BACKUP_PASSWORD`, and stays 35 days. Keep `deploy/.env` itself
in your password manager: without `BACKUP_PASSWORD` nobody reads those copies, and without
`ENCRYPTION_KEYS` the keys saved inside them cannot be read.

If the whole server is lost: put the project and the `deploy/.env` you kept on a new one, then
`pnpm prod:up`, `pnpm prod:backups` for the names, and `pnpm prod:restore <name> --no-backup`.

- `BACKUP_HOUR` is when, `BACKUP_KEEP_DAYS` and `BACKUP_KEEP_WEEKS` how many stay, and `BACKUP_DIR` a
  folder of the server or of another disk.
- With `STORAGE_DRIVER=s3` the files are not on the server and not in the backup: turn on versioning in
  their bucket.
- A database someone else hosts (RDS, for one) is outside this: turn its backups on there.

### Something deleted by mistake

One record does not take a backup: what is deleted in the admin (a page, a post, a file, a message, a
record of any module you generated) stays 30 days under Settings → «المحذوفات», and comes back in one
press with what was deleted with it. Whoever may see that kind of record sees it there, and whoever may
delete it may bring it back. Accounts, roles and the visitors' chats are gone at once.

### When something breaks

Whoever's role has `problems:view` (and the administrators) is told by email and in the app when the
API meets an unexpected error, a background job fails after all its tries, a page of the admin breaks,
the backups fail or are late, or the disk is nearly full. Each is told once however often it happens,
and again if it comes back after you marked it resolved. They are all under Settings → «الأعطال والنسخ
الاحتياطي», with what a developer needs and nothing of who sent the request.

A server that is down altogether cannot tell you: have a monitor outside it (UptimeRobot, Better Stack
or another) ask `https://app.example.com/api/v1/health` every few minutes.

### The site and the app on one domain

Give `prod:init` the same domain for both: the site is then at `example.com`, the app at
`example.com/admin` and the API at `example.com/api`. The whole difference is one line of
`deploy/.env`, `APP_PATH=/admin`: the app is built for that path, the links in emails open there, and
Caddy reads `Caddyfile.one-domain`. An installation on two domains moves by editing `APP_DOMAIN` and
`APP_PATH`, then `pnpm prod:up`.

A domain of its own is still the better place for the app, even a subdomain like `app.example.com`. On
one domain, the ad platforms' tags and any script added to the site run where the browser keeps your
team's sign-in, and could reach it.

The sections below are the same parts one by one, for a host other than one server.

## The API

A Docker image, built from the project's root:

```bash
docker build -f apps/api/Dockerfile -t acme-api .
```

Before a new version starts, apply the migrations to the production database as a separate step:

```bash
DATABASE_URL=… pnpm --filter @acme/api db:deploy   # postgresql://… or mysql://…
```

Then run it:

```bash
docker run --env-file api.env -p 3000:3000 acme-api
```

The production settings in `api.env`:

| Variable             | Value                                                                                                                |
| -------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`           | `production`                                                                                                         |
| `HOST`               | the address to listen on: every one unless set, `127.0.0.1` behind nginx on the same server                          |
| `DATABASE_URL`       | the production database                                                                                              |
| `JWT_SECRET`         | a random string of 32 characters or more, for production only                                                        |
| `ENCRYPTION_KEYS`    | `k1:` and 32 random bytes in base64, for production only. To rotate: the new one first, then the old                 |
| `APP_NAME`           | the app's name in emails and in the authenticator app                                                                |
| `APP_URL`            | the web app's address: invitation links open there                                                                   |
| `EMAIL_DRIVER`       | `smtp` or `resend`, with `EMAIL_FROM` and `SMTP_*` or `RESEND_API_KEY`; or `none` until it is set in the admin       |
| `SMS_DRIVER`         | `unifonic`, `4jawaly`, `taqnyat` or `msegat`, with `SMS_SENDER` and `SMS_API_KEY`; or `none`, no text messages       |
| `CORS_ORIGINS`       | the apps' origins, when they are not on the API's own origin                                                         |
| `TRUST_PROXY_HOPS`   | `1` behind one load balancer                                                                                         |
| `JOBS_DRIVER`        | `bullmq`, so background jobs survive restarts and retry                                                              |
| `REDIS_URL`          | with `bullmq`: `redis://…`. The rate limits are counted there too, one count for every instance                      |
| `RATE_LIMIT`         | the requests one address may make a minute (300 unless set): one office is often one address                         |
| `BACKUP_STATUS_FILE` | where the backup service says how it is doing (`deploy/compose.yml` sets it). Unset: the backups are not asked about |
| `SITE_URL`           | the public site's address: previews and «view on the site» links open there                                          |
| `SITE_API_KEY`       | 32 random characters or more, the same in the public site's settings: it tells the visitors apart                    |
| `MEDIA_BASE_URL`     | where media files are read from: `https://api.example.com/api/v1/site/media`, or a CDN                               |
| `STORAGE_DRIVER`     | `local` with a volume on `/app/storage`, or `s3` with `S3_BUCKET` and the other `S3_*`                               |

In production the API refuses to start with `EMAIL_DRIVER=log` (it sends nothing) or `console` (it
prints the messages in the log, as in development), `SMS_DRIVER=console` (it prints reset codes in
the log), an `APP_URL`, `SITE_URL` or `MEDIA_BASE_URL` on `localhost`, `STORAGE_DRIVER=memory`, or
no `SITE_API_KEY`: invitations and password resets need real emails and working links, the site's
images an address visitors reach, and a limit is each visitor's, not the whole site's.

### Email, SMS and payments from the admin

The email provider need not be ready on the day you deploy: start with `EMAIL_DRIVER=none` (and
`SMS_DRIVER=none`), then set it in **Settings → App services** («خدمات التطبيق»), with the
permission `integrations:update`. Until then invitations and password reset codes do not arrive, and each
message is logged as not sent.

- Choose the provider, type what it asks for, and press «أرسل رسالة تجريبية» (send a test message): a
  real message reaches your own email or mobile, before you save. When it fails, you see why.
- The payment gateway (Tap, PayTabs or Moyasar) is on the same page, with «جرّب المفاتيح» (try the
  keys): the gateway is asked whether it takes them.
- Keys and passwords are kept encrypted with `ENCRYPTION_KEYS`, and are not shown once saved.
- What you save is used at once, with no restart, in place of the server's variables. Remove it on the
  page and the app goes back to what the server has.

Health is at `/api/v1/health`, and Swagger at `/docs`.

## The web app

```bash
pnpm --filter @acme/web build
```

The result is static files in `apps/web/dist`. Serve them from any static host, sending `/api` to
the API on the same origin and answering every other path with `index.html`. When the API is on
another origin, build with `VITE_API_URL=https://api.example.com/api/v1` and add the app's origin to
`CORS_ORIGINS`. The built page says what it may load and call (a Content-Security-Policy, in
`apps/web/content-policy.ts`): add there anything you bring in from another address. When the app is
under a path of the site's domain, build it with `VITE_BASE=/admin/`,
and give the API and the site the whole address as `APP_URL`: `https://example.com/admin`.

## The public site

```bash
docker build -f apps/site/Dockerfile --build-arg SITE_URL=https://example.com -t acme-site .
docker run -e API_URL=http://api:3000/api/v1 -e SITE_URL=https://example.com -e APP_URL=https://app.example.com -e SITE_API_KEY=… -p 3000:3000 acme-site
```

A Node server rendering pages on the server (React Router). `API_URL` is the API as the server
reaches it (an internal network is enough); `SITE_URL` its public address, for links, preview
tags and the sitemap. Put a CDN or a cache in front: its pages say `s-maxage=60`. `SITE_URL` is
read at build time too: behind a proxy that ends HTTPS, the contact form is accepted from that
address only. `SITE_API_KEY` is the API's own value, and `TRUST_PROXY_HOPS` the proxies in front of
the site: 1 unless set (the one that ends HTTPS), 2 with a CDN before it.

## The phone app

- Set the real API address: `EXPO_PUBLIC_API_URL=https://api.example.com/api/v1`.
- Check the app's identifier in `apps/mobile/app.json` (`bundleIdentifier` and `package`) before
  the first build: it never changes once the app is in the stores.
- Build for the stores with [EAS](https://docs.expo.dev/build/introduction/): `eas build`.

## CI

The project's `.github/workflows/ci.yml` runs `pnpm verify` and the web app's browser tests on a
fresh database every time, of the kind the project is on. It needs no token: the Rawasi packages are
on the public npm.
