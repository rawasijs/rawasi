The project's generators (`pnpm rawasi …`). Start every feature with them, then write its rules.

- `make:module <resource> --fields "name:type …"`: the model and migration, repository, service,
  controller, DTOs, permissions, a service spec and an e2e spec, in the starter's shape. Types:
  `string name text int money boolean date datetime uuid mobile`, `ref:<module>`, `enum:a|b`; `?`
  optional. `name` is a person's or a company's, found in either language; a `string` called `name`,
  `nameEn` or `customerName` is one already. Then `pnpm db:migrate` and `pnpm api:types`. The
  migration is in the SQL of the database `prisma/schema.prisma` names (PostgreSQL, or MySQL and
  MariaDB): never write one by hand for a table it can make.
- `make:page <resource>`: its screens in the web and phone apps, from `apps/api/openapi.json`.
- `make:job <name> --module <m> [--cron …]`, `remove:module <resource>`, `add <feature>`.
- `db use mysql|mariadb`: the whole project moved to that database, without its data. Only when the
  person asks for it, and after a commit; then `pnpm db:setup`, what it listed to move by hand, and
  `pnpm verify`.
- Keep the `rawasi:` marker comments: the generators write above them.
- `pnpm rawasi ai:update` after upgrading the @rawasi packages: these guidelines follow the
  versions installed.
