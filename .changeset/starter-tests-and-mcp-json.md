---
'create-rawasi': patch
'@rawasi/make': patch
---

A project made with `--title` passes its own e2e tests: the API's test setup pins `APP_NAME` (and
`SIGN_UP`), which Prisma otherwise loaded from `apps/api/.env`. `rawasi ai:install` and `ai:update`
write `.mcp.json`, `.cursor/mcp.json` and `.vscode/mcp.json` as Prettier lays them out, so a
project's `pnpm verify` passes after them.
