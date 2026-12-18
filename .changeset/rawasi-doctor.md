---
'@rawasi/make': minor
'create-rawasi': minor
---

`rawasi doctor` (`pnpm doctor` in the starter) checks what a project needs to run, in the order to
fix it: Node and pnpm, the packages, `apps/api/.env` and its secrets, the database (answering, its
migrations applied, started the way the project runs it), the Prisma client and the apps' ports;
each problem with its fix, exit code 1 while one remains. Exports: `checkProject`,
`formatChecks`, `readEnvFile`, `atLeast`, `databaseMode`.
