---
'create-rawasi': minor
---

`pnpm db:texts`: correct the words of a site already running.

- `apps/api/prisma/content/changes.json` holds sets of changes: a page or a post, the words it says, and those to put in their place. The command tells what it would change; `--save` changes it, only where a page still says the old words, so what was edited in the admin stays, and each page is kept as it was in its history.
- A set with `waits` is made only by its key, `--set <key>`. The starter comes with one example that waits.
