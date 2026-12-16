# syntax=docker/dockerfile:1
# The public site's image, built from the repository root (the lockfile and vendor/, if any, are there):
#   docker build -f apps/site/Dockerfile --build-arg SITE_URL=https://example.sa -t site .
#   docker run -e API_URL=http://api:3000/api/v1 -e SITE_URL=https://example.sa -p 3000:3000 site
FROM node:24-alpine AS build
WORKDIR /repo
RUN corepack enable
# The site's address when it is built: the host forms may be posted from (react-router.config.ts).
ARG SITE_URL
COPY . .
RUN pnpm install --frozen-lockfile --filter @starter/site... \
 && pnpm --filter @starter/site build \
 && pnpm --filter @starter/site deploy --prod --legacy /app

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000
# build/ (the server and the browser's files), package.json and the production node_modules.
COPY --from=build /app ./
USER node
EXPOSE 3000
# API_URL and SITE_URL come from the environment (see .env.example).
CMD ["node", "node_modules/@react-router/serve/bin.cjs", "./build/server/index.js"]
