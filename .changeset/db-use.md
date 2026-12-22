---
'@rawasi/make': minor
'create-rawasi': minor
---

`rawasi db use mysql` (or `mariadb`) moves a project to another database: from PostgreSQL to MySQL or MariaDB, or between those two.

- Its `schema.prisma` is converted, its own models with the starter's, and its migrations become one, in that database's SQL, that makes every table. It asks for them to be committed first.
- Docker, CI, the production stack, the scripts, the texts and `apps/api/.env` follow, the project's own changes kept as `rawasi add` keeps them.
- What was written by hand for PostgreSQL is listed with its lines: SQL in the code, `mode: 'insensitive'`, and what the project's migrations did besides tables. Fields that use what only PostgreSQL has stop it before anything is written.
- No data is moved: the old database is left as it is. A project made before the database was a choice stays on PostgreSQL.

It runs `create-rawasi use`, of the version the project was made with. The library: `useCommand` in `@rawasi/make`.
