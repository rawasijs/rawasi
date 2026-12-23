---
title: The database
description: PostgreSQL, MySQL or MariaDB, chosen when the project is made; your tables written once, in one file.
---

A project runs on **PostgreSQL**, **MySQL** or **MariaDB**. You choose one when you make it, and then
write SQL for none of them: a table is described once in `schema.prisma`, and its migration is
written in your database's own SQL.

## Choose one

```bash
npm create rawasi@latest acme                       # it asks
npm create rawasi@latest acme -- --engine mysql --yes
```

|                          | PostgreSQL (the default)                | MySQL              | MariaDB            |
| ------------------------ | --------------------------------------- | ------------------ | ------------------ |
| Option                   | `--engine postgresql`                   | `--engine mysql`   | `--engine mariadb` |
| Version                  | 16 or newer                             | 8.0.21 or newer    | 10.6 or newer      |
| Where, while you develop | inside the project, Docker, or your own | Docker or your own | Docker or your own |
| `DATABASE_URL`           | `postgresql://…`                        | `mysql://…`        | `mysql://…`        |
| In Docker and production | `postgres:16`                           | `mysql:8.4`        | `mariadb:11.8`     |

`--db` says where it runs (`embedded`, `docker` or `local`), `--engine` which one it is.
`--database-url mysql://…` alone is enough for MySQL; for MariaDB add `--engine mariadb`, whose
addresses look the same.

Everything in the starter runs on the three with the same code: accounts, organizations,
subscriptions, the CMS, invoices and ZATCA, Excel imports, the Arabic search. The same tests pass on
each. With no reason for another, take PostgreSQL: it comes inside the project, with no Docker and
nothing to install.

## Write a table once

The generator writes for your database, from the same command:

```bash
pnpm rawasi make:module customers --fields "name:string phone:mobile status:enum:active|paused"
```

In a project on PostgreSQL:

```sql
CREATE TABLE "customers" (
    "id" UUID NOT NULL,
    "name" TEXT COLLATE rawasi_ar NOT NULL,
    "status" "CustomerStatus" NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
```

And in one on MySQL or MariaDB:

```sql
CREATE TABLE `customers` (
    `id` CHAR(36) NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `status` ENUM('active', 'paused') NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
```

A table or a field you add yourself: change `apps/api/prisma/schema.prisma`, then

```bash
pnpm --filter ./apps/api db:migrate --name customers_notes
```

It compares the file with your database, writes the migration and applies it. The other commands
(`make:page`, `make:job`, `remove:module`, `rawasi add`, `rawasi doctor`) are the same on every
database.

## Code that runs on any of them

The repositories are written with Prisma, so they are the same on the three. The little databases do
their own way is in one file, `apps/api/src/database/engine.ts`. Use it, and your code runs on any:

| For                                 | Write                                        | Not                        |
| ----------------------------------- | -------------------------------------------- | -------------------------- |
| names in the order people read them | `orderBy: [...byName(), { id: 'asc' }]`      | `orderBy: { name: 'asc' }` |
| a list of texts on a record         | `Json @default("[]")`, read by `textList(…)` | `String[]`                 |
| a filter that ignores case          | `ignoringCase({ contains: q })`              | `mode: 'insensitive'`      |
| add or change in one step           | `upserting(() => db.counter.upsert({ … }))`  | `upsert` alone             |
| an id inside SQL written by hand    | `uuid(id)`                                   | `${id}::uuid`              |

The Arabic search is as it was: `make:module` writes the `search_text` and `sound_text` columns for
each database, so «احمد» finds «أحمد», and `Ahmed` does too, on the three.

## The differences you see

- **The order of names:** PostgreSQL sorts numbers by value («وحدة 9» before «وحدة 10») and Arabic
  before Latin. MySQL and MariaDB sort by letters: «أحمد» beside «احمد», and «وحدة 10» before
  «وحدة 9».
- **How long a text is:** in MySQL a short text has a length: the generator's `string` is 255
  characters, its `text` has no limit. A field you add without a `@db` type gets 191 characters.
- **What is unique:** MySQL compares texts whatever their case or accents, so a unique name «Ali» is
  «ali». Where every letter counts (a code, a file's key), add `COLLATE utf8mb4_bin` to the column in
  its migration.

## A server of your own

With Docker it is all set. With a server you run:

- **While you develop**, the user in `DATABASE_URL` may create databases: `db:migrate` tries each new
  migration on a temporary one before yours. In production `db:deploy` does not need it.
- **MySQL and MariaDB** run with `transaction-isolation = READ-COMMITTED`, as in `docker-compose.yml`:
  a write that waited for another sees what it wrote, as in PostgreSQL. MariaDB 11.6 and newer need
  it: as they come, they refuse one of two writes to a record made at the same moment. The API says
  so in its log when it starts, and `pnpm rawasi doctor` does too.

The production stack in `deploy/` runs the database you chose, and so does the project's CI.

## Move a project you have

On PostgreSQL, and you want MySQL or MariaDB? Commit your work first, then:

```bash
pnpm rawasi db use mysql      # or mariadb
pnpm db:setup                 # the new one, with its tables
pnpm verify                   # every check, on it
```

It asks where the database runs (or say it: `--db docker`, or `--database-url mysql://…` for a
server of your own), then:

- **It converts all your tables**, the starter's and your own. The old migrations become one, in the
  new database's SQL, that makes every table; the old ones are in git.
- **It changes what is around them:** Docker, `deploy/`, CI, `apps/api/.env` and the instructions.
  Your changes there stay; a line both you and it changed is marked `<<<<<<<` for you to choose.
- **It lists what you wrote by hand for PostgreSQL**, with the place of each line, for you to move:
  SQL in the code, `mode: 'insensitive'`, and what a migration did besides tables (a function, a
  trigger, rows it inserted).

When your tables use what only PostgreSQL has, such as `String[]` (`Json @default("[]")` takes its
place), it stops before it changes anything, and names the field.

**Data does not move:** the new database starts empty, in development and in production, and the old
one stays as it is where it is. If the project has data you need, moving it is yours to do.

It moves from PostgreSQL to MySQL or MariaDB, and between those two, never to PostgreSQL. It refuses
a project made before the database was a choice: its code is written for PostgreSQL alone.

## What is not here

- **Moving data** from one database to another: `rawasi db use` moves the tables and the code, not
  the records.
- **MongoDB:** the starter is built on related tables: foreign keys, transactions that write several
  tables or nothing, invoice numbers without gaps. No one migration describes that and MongoDB both.
  The `@rawasi` packages themselves know no database: each one that stores something takes it
  through a port (a store interface) your project implements on whatever it likes.
- **SQLite:** not supported. PostgreSQL inside the project gives what people want it for: no server
  to install.
