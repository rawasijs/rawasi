---
'@rawasi/nest-common': minor
'@rawasi/nest-jobs': minor
'@rawasi/make': minor
'create-rawasi': minor
---

Backups that are really tried, and a word when something breaks.

- **Backups** (`deploy/`): every night the database (PostgreSQL, MySQL or MariaDB) and the uploaded files, the last 7 days and 4 weeks kept, and once a week one is restored into a database of its own to know that it works. `pnpm prod:backup`, `pnpm prod:backups` and `pnpm prod:restore <name>`. With `BACKUP_S3_*` in `deploy/.env`, each goes to any S3 too, encrypted with `BACKUP_PASSWORD` (`pnpm prod:init` makes one; a project made before adds it by hand).
- **Problems** (`modules/problems`, `/platform/problems`, `problems:view` and `update`): unexpected errors of the API, jobs that failed for good, pages of the web app that broke, backups that failed or are late, a disk nearly full. Each is kept once with how often it was met and nothing of what the person sent; the staff are told by email and in the app once, and again when it comes back after «resolved».
- `setupApp`'s (and `AllExceptionsFilter`'s) `onError` hears of every answer of 500 and above, with the route as declared; a `JobRun` has its `cause`.
- The notifications a person may turn off offer the staff's own only to those who are sent them.
- `deploy/Caddyfile.one-domain` no longer keeps the starter's markers in a project.
