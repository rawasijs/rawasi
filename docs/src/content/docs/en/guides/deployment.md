---
title: Deployment
description: The API's Docker image, migrations, the web app's files, and the phone app's store builds.
---

## The API

A Docker image, built from the project's root:

```bash
docker build -f apps/api/Dockerfile -t acme-api .
```

Before a new version starts, apply the migrations to the production database as a separate step:

```bash
DATABASE_URL=postgresql://… pnpm --filter @acme/api db:deploy
```

Then run it:

```bash
docker run --env-file api.env -p 3000:3000 acme-api
```

The production settings in `api.env`:

| Variable           | Value                                                                                                        |
| ------------------ | ------------------------------------------------------------------------------------------------------------ |
| `NODE_ENV`         | `production`                                                                                                 |
| `DATABASE_URL`     | the production database                                                                                      |
| `JWT_SECRET`       | a random string of 32 characters or more, for production only                                                |
| `ENCRYPTION_KEYS`  | `k1:` and 32 random bytes in base64, for production only. To rotate: the new one first, then the old         |
| `APP_NAME`         | the app's name in emails and in the authenticator app                                                        |
| `APP_URL`          | the web app's address: invitation links open there                                                           |
| `EMAIL_DRIVER`     | `smtp` or `resend`, with `EMAIL_FROM` and `SMTP_*` or `RESEND_API_KEY`                                       |
| `SMS_DRIVER`       | `unifonic`, `4jawaly`, `taqnyat` or `msegat`, with `SMS_SENDER` and `SMS_API_KEY`; or `log`, sending nothing |
| `CORS_ORIGINS`     | the apps' origins, when they are not on the API's own origin                                                 |
| `TRUST_PROXY_HOPS` | `1` behind one load balancer                                                                                 |
| `JOBS_DRIVER`      | `bullmq`, so background jobs survive restarts and retry                                                      |
| `REDIS_URL`        | with `bullmq`: `redis://…`                                                                                   |
| `SITE_URL`         | the public site's address: previews and «view on the site» links open there                                  |
| `MEDIA_BASE_URL`   | where media files are read from: `https://api.example.com/api/v1/site/media`, or a CDN                       |
| `STORAGE_DRIVER`   | `local` with a volume on `/app/storage`, or `s3` with `S3_BUCKET` and the other `S3_*`                       |

In production the API refuses to start with `EMAIL_DRIVER=log` (it sends nothing) or `console` (it
prints the messages in the log, as in development), `SMS_DRIVER=console` (it prints reset codes in
the log), an `APP_URL`,
`SITE_URL` or `MEDIA_BASE_URL` on `localhost`, or `STORAGE_DRIVER=memory`: invitations and
password resets need real emails and working links, and the site's images an address visitors
reach.

Health is at `/api/v1/health`, and Swagger at `/docs`.

## The web app

```bash
pnpm --filter @acme/web build
```

The result is static files in `apps/web/dist`. Serve them from any static host, sending `/api` to
the API on the same origin and answering every other path with `index.html`. When the API is on
another origin, build with `VITE_API_URL=https://api.example.com/api/v1` and add the app's origin to
`CORS_ORIGINS`.

## The public site

```bash
docker build -f apps/site/Dockerfile --build-arg SITE_URL=https://example.com -t acme-site .
docker run -e API_URL=http://api:3000/api/v1 -e SITE_URL=https://example.com -p 3000:3000 acme-site
```

A Node server rendering pages on the server (React Router). `API_URL` is the API as the server
reaches it (an internal network is enough); `SITE_URL` its public address, for links, preview
tags and the sitemap. Put a CDN or a cache in front: its pages say `s-maxage=60`. `SITE_URL` is
read at build time too: behind a proxy that ends HTTPS, the contact form is accepted from that
address only.

## The phone app

- Set the real API address: `EXPO_PUBLIC_API_URL=https://api.example.com/api/v1`.
- Check the app's identifier in `apps/mobile/app.json` (`bundleIdentifier` and `package`) before
  the first build: it never changes once the app is in the stores.
- Build for the stores with [EAS](https://docs.expo.dev/build/introduction/): `eas build`.

## CI

The project's `.github/workflows/ci.yml` runs `pnpm verify` and the web app's browser tests on a
fresh PostgreSQL every time. It needs no token: the Rawasi packages are on the public npm.
