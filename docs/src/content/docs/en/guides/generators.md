---
title: Generators
description: Write a whole feature, from its table to its screens on the web and the phone, with its tests.
---

The `rawasi` command in a project writes a feature in the same shape as the starter's own
`members`, `roles` and `teams` modules. What it writes compiles and passes its own tests as it is;
then you add your business rules.

## Without remembering an option

```bash
pnpm rawasi
```

`rawasi` alone asks what to make: a module, its screens, a background job, or taking a module out.
For a module it asks each field in turn (its name, its type from a list, its Arabic label, whether
it may be empty), shows the same as a command, writes it, then offers to apply the migration,
update the types and write the screens at once. Everything below is what it does, as options.

## A module: `make:module`

```bash
cd apps/api
pnpm rawasi make:module customers --fields "name:string phone:mobile email:string?" --label-ar "العملاء"
pnpm rawasi make:module invoices --fields "number:string amount:money dueDate:date? status:enum:draft|sent|paid customerId:ref:customers" --label-ar "الفواتير"
pnpm db:migrate
pnpm -w api:types
```

It writes the Prisma model and its migration, the repository, service and controller, the DTOs,
the permissions (`invoices:view|create|update|delete`), the module registration, a picker route
(`/lookup`: 15 a page, with search), a service spec, an end-to-end spec, and a factory
of [made-up records in Arabic](../seed/) for `pnpm db:demo` and your tests. For a table you wrote
yourself: `pnpm rawasi make:factory lease_items`.

With [Excel and CSV](../spreadsheets/) it also writes `invoices.sheet.ts`: the list goes out as a
file, and records come in from one. `--labels-ar "number=رقم الفاتورة, status.draft=مسودة"` names the
files' columns in Arabic, and `make:page` takes the same names.

Every record belongs to the organization the request acts in (an `organization_id` column): the
repository filters every query by it, a ref is checked inside that same organization (a person in
`ref:users` must be one of its members), and the end-to-end spec checks that another organization
sees none of it.

| Type           | Becomes                                             |
| -------------- | --------------------------------------------------- |
| `string`       | short text, searched (in Arabic too)                |
| `name`         | a person's or a company's, found in either language |
| `text`         | long text                                           |
| `int`          | a whole number                                      |
| `money`        | an amount in halalas (an integer, no float)         |
| `boolean`      | yes or no                                           |
| `date`         | a civil date, `YYYY-MM-DD`                          |
| `datetime`     | an instant, in UTC                                  |
| `uuid`         | an id you can filter by                             |
| `mobile`       | a Saudi mobile, stored as `+966…`                   |
| `ref:<module>` | a relation to another module (foreign key)          |
| `enum:a\|b\|c` | a fixed list of values                              |

A `?` after the type makes the field optional. Make the module a ref points at first (`customers`
before `invoices`). Any `string` called `name` or ending in `Name` (`customerName`, `nameEn`) is a
name too: `Khalid` [finds «خالد»](../arabic/#a-name-in-either-language). With
[countries and cities](../seed/), `cityId:ref:cities` points a record at a city that is already in
your database.

## Its screens: `make:page`

```bash
pnpm -w rawasi make:page invoices --labels-ar "number=رقم الفاتورة, amount=المبلغ, status=الحالة, status.draft=مسودة, status.sent=مرسلة, status.paid=مدفوعة, customerId=العميل"
```

It reads the API's own document (`apps/api/openapi.json`) and writes:

- the types and calls, the form's checks in `packages/shared` (one copy for both apps) with their
  test, and the Arabic words;
- **on the web:** a list with search, every filter the module has and paging (each row is a card on a
  phone), and **a full-width page for each record** at an address of its own: `/invoices/new` for a
  new one and `/invoices/<id>` for one there is, so its link can be copied and sent, and the way back
  leads to the list as it was left. It has the fields with a save bar, what is known about the record
  and its files beside them, and delete. With them, their routes, the menu link and the test;
- **on the phone:** the list and form screens, their store, a test and a link under «المزيد».

In a project with only one of the two apps (`--apps api,web`, say), it writes only that one's screens.

Each field gets its control: text, numbers, money in riyals, yes or no, dates, a fixed list, a
Saudi mobile, and a picker that searches the other module for a ref. What a person may not do is
not shown to them.

A yes-or-no field called `isPublished` becomes a switch in the row itself, to publish and hide from
the list. A module with no route for one record (`GET /invoices/{id}`) gets its list only.

:::note[A project made with 0.34 or older]
Its admin has the earlier shape: a record opens in a pane beside the list. The generator can tell, and
writes its screens in the shape it has.
:::

Labels you don't give stay in English in `packages/strings/src/ar.ts`, and the command lists them. The English
admin's words are written in `en.ts` from the fields' names: change them there.
The pages are the start of the feature's screens: change them freely, the generator never touches
them again.

## Background jobs: `make:job`

```bash
pnpm rawasi make:job send-receipt --module invoices --data "invoiceId:uuid"
pnpm rawasi make:job release-deposits --module invoices --cron "0 * * * *"
```

Long work (an email after a payment, a nightly clean-up) is a job, never done inside the request.
Jobs run in process in development and tests, and on Redis in production (`JOBS_DRIVER=bullmq`).

## Taking a module out: `remove:module`

```bash
pnpm rawasi remove:module invoices
```

It writes a new migration that drops its table (old migrations are never edited), and refuses while
anything still points at it.

:::note[The `rawasi:` markers]
The starter has comments like `// rawasi:modules` and `// rawasi:routes`. The generators add their
lines above them: keep them.
:::
