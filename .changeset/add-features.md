---
'create-rawasi': minor
'@rawasi/make': minor
---

Add a feature to a project after it was made: `pnpm rawasi add <feature>`.

- `pnpm rawasi add accounts` (or `organizations`, `billing`, `cms`; the features they need come with them) runs `create-rawasi add` of the version the project was made with (`pnpm dlx`, or `--from` a built checkout).
- A project's root `package.json` now says how it was made (`"rawasi"`: the version, apps, features, database, title and ports). `create-rawasi add` makes the starter twice that way, without and with the features, lays both out with the project's Prettier, and merges the difference into the project's files with `git merge-file`, keeping its own changes. Where both only added lines at one place (a generated module and the feature's, above a marker), both stay, the feature's first; lines both changed are left marked for a person.
- `apps/api/openapi.json` and the package manifests are joined key by key (dependencies in name order), the API's types are made again from the joined document, the feature's migrations are renamed to run after the project's own, and `apps/api/.env` gets the settings it lacks, with fresh secrets and the first administrator's password. Then `pnpm install`; after it, `pnpm db:setup` and `pnpm verify`.
