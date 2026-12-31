# @rawasi/make

The `rawasi` command in a project made by
[`create-rawasi`](https://github.com/rawasijs/rawasi/tree/main/packages/create-app): it writes a
feature from its table to its phone screen, in the same shape as the starter's own `members`,
`roles` and `teams`, and everything it writes compiles and passes its own tests.

## Without remembering an option

```bash
pnpm rawasi
```

In a terminal, `rawasi` alone asks: a module, screens for a module, a background job, made-up records
for a table, or taking a module out. For a module it asks its name, its Arabic name, then each field (its name, its type
from a list with what each means, its Arabic label, whether it may be empty; a ref's module, an
enum's values), shows the same as a command, writes it, and offers to apply its migration, update
the apps' types and write its screens in one go. The options below do the same in scripts.

## When something does not start

```bash
pnpm rawasi doctor    # (pnpm doctor is pnpm's own)
```

Checks Node and pnpm, the packages, `apps/api/.env` and its secrets, the database (answering, its
migrations applied, started the way the project runs it), the Prisma client and the apps' ports,
and prints each problem with the command or edit that fixes it. The exit code is 1 while one
remains.

## A module

```bash
cd apps/api
pnpm rawasi make:module customers --fields "name:string phone:mobile email:string?" --label-ar "العملاء"
pnpm rawasi make:module invoices --fields "number:string amount:money dueDate:date? status:enum:draft|sent|paid customerId:ref:customers" --label-ar "الفواتير"
pnpm db:migrate
pnpm -w api:types    # openapi.json and the types the web and phone apps call it with
```

Model and migration, repository, service, controller, DTOs, permissions, module registration, a
picker route when the module has a name to show (`/lookup`: 15 at a time, search, the chosen ones
first), a service spec, an e2e spec and a factory of made-up rows in Arabic (below). The model's types and the migration are in the project's own
database's SQL, as `prisma/schema.prisma` says: PostgreSQL's, or MySQL's (`provider = "mysql"`, for
MariaDB too), the Arabic search columns included. Every other file is the same on each.

In a project with the `spreadsheets` feature, also `<module>.sheet.ts`: the list goes out as an Excel
or CSV file (`GET /<module>/export`, with its filters) and records come in from one, every row
checked by the create DTO. `--labels-ar "number=رقم الفاتورة, status.draft=مسودة"` names the files'
columns in Arabic; `make:page` uses the same names, and one given there reaches the files too.

In a project with organizations, every record belongs to the organization the request acts in
(`x-organization-id`): the table gets an `organization_id` (gone with its organization), each layer
takes it first, and every query filters by it, so a record of another organization is never
listed, read, changed or deleted. A ref is checked inside the same organization (a person,
`ref:users`, must be one of its members), and the e2e spec tries each from another organization.
In a project without them (`create-rawasi --features` leaving out `organizations`), the records are
the app's, its keys are the staff's (`platform`, held through their roles), and a person is picked
among every account (`/platform/users/lookup`). A project with its structure only (no accounts) has
no permissions to name: `make:module`, `make:page`, `make:factory` and `remove:module` say so and
change nothing.

Field types: `string` (searched), `name` (a person's or a company's), `text`, `int`, `money`
(halalas), `boolean`, `date` (`YYYY-MM-DD`), `datetime`, `uuid`, `mobile` (a Saudi mobile, stored as
`+966…`), `ref:<module>` (a foreign key) and `enum:a|b|c`; `?` makes a field optional. In a project
with the `places` feature a ref also points at the seed's countries, regions, governorates and
cities: `cityId:ref:cities`, `nationalityId:ref:countries`.

A name is found in either language: «خالد العتيبي» from "Khaled Alotaibi", and back
([`@rawasi/arabic`](https://github.com/rawasijs/rawasi/tree/main/packages/arabic)). A `string` called
`name`, or ending in `Name`, is one already, with a language after it or not (`customerName`,
`nameEn`); `driver:name` says so for one called something else. A project made before the starter had
`src/database/name-search.ts` searches names as any other text, until it takes that file
([how](https://rawasijs.github.io/rawasi/en/guides/arabic/#a-name-in-either-language)).

## Its made-up rows, in Arabic

```bash
pnpm -w db:demo    # 25 rows of each module where it has none (in every organization)
```

`make:module` also writes `prisma/demo/modules/<module>.ts`, with
[`@rawasi/seed`](https://github.com/rawasijs/rawasi/tree/main/packages/seed): the module's factory,
which says what one of its records looks like, and what adds some of them. Each value is chosen by
its field's name and type:

```ts
export const customerFactory = ({ places }: Pick<Demo, 'places'>) =>
  defineFactory('customers', (faker) => {
    const person = faker.person();
    return {
      name: person.name, // «نورة عبدالله القحطاني»
      phone: person.mobile,
      email: faker.maybe(() => person.email),
      isActive: faker.boolean(0.9),
      cityId: faker.maybe(() => places.city(faker).id),
      notes: faker.maybe(() => faker.note()),
    };
  });
```

The values of a record agree with each other. Fields that tell of one person, company, product or
place tell of the same one; `nameEn` and `descriptionEn` are the English of `nameAr` and
`descriptionAr`; a total is the price times the quantity, less the discount, with its VAT;
a net salary is what was earned less what was taken off; never more seats are booked than there are;
what was delivered had been shipped, and shipped after it was paid for. A thing there is one of (a
branch in a city, a department, a category) gets 8 rows.

Your tests take their records from the same factory, and say only what they are about:

```ts
const customers = customerFactory({ places: await demoPlaces(prisma) });

await prisma.customer.createMany({ data: customers.many(30, { organizationId }) });
await prisma.customer.create({ data: customers.make({ organizationId, isActive: false }) });
```

It is the project's from then on: change it with the module, so the screens show what people will
see.

For a table the project has already, written by hand or before this, `make:factory` reads it from
`prisma/schema.prisma`, writes the same file and adds it to `pnpm db:demo`:

```bash
pnpm rawasi make:factory lease_items
```

A row it points at is taken from the rows there are, so those are made first, and an optional column
whose name says nothing is left empty and listed for you to fill. A table of the starter's own can
have one too.

## Its screens

```bash
pnpm -w rawasi make:page customers --labels-ar "name=الاسم, phone=الجوال, email=البريد"
pnpm -w rawasi make:page invoices --labels-ar "number=رقم الفاتورة, amount=المبلغ, status=الحالة, status.draft=مسودة, status.sent=مرسلة, status.paid=مدفوعة, customerId=العميل"
```

Read from the API's own document (`apps/api/openapi.json`): the types and the client's routes; the
form's checks in `packages/shared` (the two apps use the same ones), with a test; the Arabic words;
in `apps/web` the list (search, every filter, paging, a card for each row on a phone and, when the
module has its sheet, export and import) and a full-width page for each record at an address of its
own (`/invoices/new`, `/invoices/<id>`: the fields, the save bar, what is known about it, its files,
delete), their routes, menu link and test; in `apps/mobile` the list and form screens, their hooks and
store slice, a test and a link under «المزيد». A project made with 0.34 or older gets the web screens in
its own shape (a record opens in a pane beside the list). Each field gets its control: text, numbers, money in riyals, yes/no, dates, a fixed
list, a Saudi mobile, a picker for a ref. What a person may not do is not shown to them. Labels
not given stay in English in `packages/strings/src/ar.ts`, and the command lists them; the English words go
in `en.ts` beside it, from the fields' names. The pages
are the start of the feature's screens: change them freely, the generator never touches them
again.

## Background jobs

Background work is a job (run in process in development and tests, and on Redis with
`JOBS_DRIVER=bullmq` in production):

```bash
pnpm rawasi make:job send-receipt --module invoices --data "invoiceId:uuid"
pnpm rawasi make:job release-deposits --module invoices --cron "0 * * * *"
```

## Taking a module back out

Its code, its made-up rows and its permissions go, and a new migration drops its table (committed
migrations are never edited); it refuses while anything still points at it:

```bash
pnpm rawasi remove:module invoices
```

## A feature added later

A feature the project was made without (`accounts`, `organizations`, `billing`, `cms`, `marketing`,
`follow-ups`, `approvals`, `payment-links`, `webhooks`, `places`, `audit`, `attachments`, `spreadsheets`, `invoicing`, `notifications`, `assistant`, `visitor-chat`, `articles`, `whatsapp`, `connections`), with
the ones it needs, merged into its files by the create-rawasi it was made with (its root
`package.json`'s `"rawasi"`), its own changes kept:

```bash
pnpm rawasi add accounts
pnpm rawasi add cms --from ../rawasi   # create-rawasi from a built checkout, not the registry
```

## The AI coding tools' rules

What Claude Code, Cursor, Copilot, Codex and others read in the project, each in its own format:
the project's CLAUDE.md files, the guidelines of the @rawasi packages installed (at their
versions) and Claude Code skills for the features it has. What the project wrote is never touched.

```bash
pnpm rawasi ai:install                       # asks which tools; --agents claude,agents,cursor,copilot
pnpm rawasi ai:update                        # after an upgrade; --check in CI
```

`rawasi mcp` is the project's own MCP server on stdio (`ai:install` registers it in `.mcp.json`,
`.cursor/mcp.json` and `.vscode/mcp.json`), read only. Its tools:

- `project_info`: the features, the apps, the packages' versions, the settings' names.
- `list_routes` and `route_details`: the API's routes.
- `database_schema`, and `database_query` (read-only SQL on the development database;
  where DATABASE_URL's login is a superuser, as `rawasi_reader`, one it makes that only reads the tables).
- `permissions` and `error_codes`.
- `package_docs`: the installed @rawasi packages' docs at their versions.

## The project's own database

A project made with `create-rawasi --db embedded` (the default) runs PostgreSQL for development
without Docker or an install: the binaries come with the `embedded-postgres` package, the data
stays in `.data/postgres`, and its port, user, password and database are `DATABASE_URL` in
`apps/api/.env`. It listens on 127.0.0.1 only.

```bash
pnpm rawasi db start    # in the background, created the first time; pnpm dev runs it first
pnpm rawasi db status
pnpm rawasi db stop     # its data stays
```

## Another database

A project on PostgreSQL moves to MySQL or MariaDB, and between those two, with one command. Commit
first:

```bash
pnpm rawasi db use mysql   # or mariadb; --db docker|local, --database-url mysql://… for your own
pnpm db:setup              # the new database, with the tables and the first records
```

It converts `schema.prisma`, your own models with the starter's, and makes the migrations one, in
that database's SQL. Docker, CI, production, the scripts and `apps/api/.env` follow, your changes
kept as `rawasi add` keeps them. What was written by hand for PostgreSQL (SQL in the code, a
trigger, rows a migration inserted) is listed for you, and fields only PostgreSQL has stop it before
anything is written. No data is moved.

## Packages in the repository

`pnpm rawasi vendor --from ../rawasi` packs the `@rawasi` packages the project uses from a built
checkout into `vendor/` and points `pnpm.overrides` at them; `pnpm rawasi vendor --off` goes back
to npm.

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
