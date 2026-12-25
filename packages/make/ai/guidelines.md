The project's generators (`pnpm rawasi …`). Start every feature with them, then write its rules.

- `make:module <resource> --fields "name:type …"`: the model and migration, repository, service,
  controller, DTOs, permissions, a service spec, an e2e spec and a factory of made-up rows in Arabic
  (`prisma/demo/modules/<resource>.ts`, for `pnpm db:demo` and the tests), in the starter's shape.
  Types: `string name text int money boolean date datetime uuid mobile`, `ref:<module>`,
  `enum:a|b`; `?` optional. `name` is a person's or a company's, found in either language; a
  `string` called `name`, `nameEn` or `customerName` is one already. Then `pnpm db:migrate` and
  `pnpm api:types`. The migration is in the SQL of the database `prisma/schema.prisma` names
  (PostgreSQL, or MySQL and MariaDB): never write one by hand for a table it can make.
- With the `places` feature a city, a region, a governorate or a country is a ref to the seed's own
  (`cityId:ref:cities`, `nationalityId:ref:countries`), never a text or a new module.
- `make:page <resource>`: its screens in the web and phone apps, from `apps/api/openapi.json`. On the
  web: the list, and a full-width page for each record at `/<resource>/new` and `/<resource>/:id`
  (`components/records`). A record never opens in a side pane or a dialog.
- `make:factory <table>`: the same factory for a table that has none (one written by hand). It lists
  the columns left empty: say in the file what they hold.
- `make:job <name> --module <m> [--cron …]`, `remove:module <resource>`, `add <feature>`.
- `db use mysql|mariadb`: the whole project moved to that database, without its data. Only when the
  person asks for it, and after a commit; then `pnpm db:setup`, what it listed to move by hand, and
  `pnpm verify`.
- Keep the `rawasi:` marker comments: the generators write above them.
- `pnpm rawasi ai:update` after upgrading the @rawasi packages: these guidelines follow the
  versions installed.
