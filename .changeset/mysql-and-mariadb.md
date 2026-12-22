---
'@rawasi/shared': minor
'@rawasi/make': minor
'create-rawasi': minor
---

A project runs on PostgreSQL, MySQL or MariaDB, chosen when it is made. A table is described once, in `schema.prisma`, and its migration is written in the project's own database's SQL.

- `create-rawasi`:
  - `--engine postgresql|mysql|mariadb`, asked in a terminal; `--database-url mysql://…` alone says MySQL. The project gets that database's schema, migrations, Docker and CI services, and production stack. MySQL 8.0.21 or later, MariaDB 10.6 or later.
  - The library: `engine` on `createApp`, `isDatabaseUrl` and `defaultDatabaseUrl`; `ENGINES`, `parseEngine`, `engineOf`, `settleEngine`; `Ports.mysql`. A project's `package.json` keeps its database in `rawasi.engine`.
- `@rawasi/make`:
  - `make:module` and `remove:module` write the model and the migration for the database `schema.prisma` names.
  - `rawasi doctor` checks a MySQL address and port, names an address of another database, and warns about a MariaDB that refuses writes made at the same moment (11.6 and newer, as they come).
  - `rawasi mcp`'s `database_query` reads MySQL and MariaDB too, still read only.
  - The library: `mysqlSchema` and `mysqlMigration` write a PostgreSQL schema and its migration for MySQL and MariaDB.
- `@rawasi/shared`: `mysqlSearchKey(sql)` writes `searchKey` as a MySQL and MariaDB expression, for a generated `search_text` column.
- The starter:
  - What databases do each in their own way is in `src/database/engine.ts` (`byName`, `textList`, `ignoringCase`, `upserting`, `uuid`); every other line runs on the three.
  - Lists of texts (a role's permissions, a post's tags, the media it shows) are `Json` columns in place of `String[]`, moved by three migrations.
  - `deploy/.env` names the database's password `DATABASE_PASSWORD`, in place of `POSTGRES_PASSWORD`.

A project made before this stays on PostgreSQL, with nothing to change.
