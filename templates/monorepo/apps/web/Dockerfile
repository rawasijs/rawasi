# syntax=docker/dockerfile:1
# The web app's built files, for deploy/compose.yml: the image copies them into the volume Caddy
# serves, then exits. Built from the repository root (the lockfile and vendor/, if any, are there).
# The app calls the API at /api/v1 on its own origin, which Caddy sends on to the API.
FROM node:24-alpine AS build
WORKDIR /repo
RUN corepack enable
COPY . .
# Where the app is on its domain: / on one of its own, /admin/ beside the public site.
ARG VITE_BASE=/
ENV VITE_BASE=$VITE_BASE
RUN pnpm install --frozen-lockfile --filter @starter/web... \
 && pnpm --filter @starter/web build

FROM alpine:3
COPY --from=build /repo/apps/web/dist /web
CMD ["sh", "-c", "rm -rf /out/* && cp -R /web/. /out/"]
