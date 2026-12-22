---
'@rawasi/make': minor
'create-rawasi': patch
---

`rawasi make:module`, `make:job` and `remove:module` run from anywhere in a project, not only from `apps/api`.

The command that checks a project is `pnpm rawasi doctor`: `pnpm doctor` is pnpm's own, so the starter's script of that name never ran.
