# syntax=docker/dockerfile:1
# The API image, built from the repository root (the lockfile and vendor/, if any, are there):
#   docker build -f apps/api/Dockerfile -t api .
#   docker run --env-file apps/api/.env -p 3000:3000 api
FROM node:24-alpine AS build
WORKDIR /repo
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile --filter @starter/api... \
 && pnpm --filter @starter/api build \
 && pnpm --filter @starter/api deploy --prod --legacy /app

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
# rawasi:feature invoicing
# Chromium and an Arabic font for the invoices' PDF (PDF_CHROMIUM_PATH).
RUN apk add --no-cache chromium font-noto-arabic
ENV PDF_CHROMIUM_PATH=/usr/bin/chromium-browser
# rawasi:end invoicing
# dist/, prisma/ (migrations), package.json and the production node_modules (pnpm deploy).
COPY --from=build /app ./
# The media library's files with STORAGE_DRIVER=local: mount a volume here to keep them.
RUN mkdir -p storage && chown node:node storage
VOLUME /app/storage
USER node
EXPOSE 3000
# Migrations run as a separate step before start: `pnpm db:deploy` (prisma migrate deploy).
CMD ["node", "dist/main.js"]
