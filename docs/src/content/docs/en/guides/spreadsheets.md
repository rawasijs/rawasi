---
title: Excel and CSV
description: Every generated list goes out as a file and comes in from one, problems with their line, up to a million rows.
---

A project made with the `spreadsheets` feature (on by default, or `pnpm rawasi add spreadsheets`
later) gives each module `make:module` writes an export and an import, and `make:page` puts both
buttons above the list on the web.

## An import, as people see it

1. **The file:** they upload an Excel file (`.xlsx`) or a CSV, or download one ready to fill in: its
   columns in Arabic, lists to pick fixed values from, and a second sheet explaining each column
   with an example.
2. **Its columns:** matched by their Arabic or English name however it is spelled, and the rest
   picked by hand.
3. **The review:** how many rows are good and the first of them as they will be saved; the refused
   ones with their line and why. They download only those, fix them in that file, and upload it.
4. **Saving:** the good rows only, all of them together or none.

Nothing is saved before they confirm. Checking and saving run in the background: the dialog can be
closed, and opens again where it was.

## What is read

| Type           | What a cell may hold                                                         |
| -------------- | ---------------------------------------------------------------------------- |
| `money`        | riyals: `1250.50`, or `١٬٢٥٠٫٥٠ ر.س`                                         |
| `date`         | an Excel date, `2026-01-15`, or `15/01/2026` (the day before the month)      |
| `datetime`     | Riyadh's time: `2026-01-15 09:30`                                            |
| `boolean`      | yes and no in both languages, 1 and 0; empty is no                           |
| `mobile`       | a Saudi mobile written any way, even `551234567` once Excel dropped its zero |
| `enum`         | its Arabic or English label, or the value itself                             |
| `ref:<module>` | the record's name, or its id when the name is not the only one               |

A Hijri date is refused with that reason, never guessed at. The CSV that Excel saves on an Arabic
Windows is read as it is. Then every row passes the **same rules** as `POST`: the module's create DTO.

:::caution[What does not run on an import]
Rows are saved in one go, so rules written inside the service's `create()` do not run on them. Put
them in the DTO, or in a database constraint. An import adds new records only; it changes none.
:::

## Exporting

`GET /api/v1/invoices/export?format=xlsx` (or `csv`) gives the whole list with its search and
filters, read and sent row by row: amounts in riyals, times in Riyadh, a ref by its record's name,
headers in the request's language. The file imports back as it is.

## Who may

- **Import:** `spreadsheets:import`, with the module's own `invoices:create`. Each import is its
  person's alone.
- **Export:** `spreadsheets:export`, with `invoices:view`: taking the whole list away is not the same
  as seeing a page of it.

With organizations, records are saved in the one the person acts in, and names are looked for among
its own. With the activity log, an import is one entry: how many, from which file.

## How much

| Setting           | Default | Meaning                                   |
| ----------------- | ------- | ----------------------------------------- |
| `IMPORT_MAX_MB`   | 200     | the largest file                          |
| `IMPORT_MAX_ROWS` | 1048575 | the most rows (all one Excel sheet holds) |

A file is read a thousand rows at a time, never whole in memory. To see it on your machine:

```bash
cd apps/api
MILLION_ROWS=1 pnpm test:e2e spreadsheets   # a million rows of CSV, then Excel, with time and memory
```

## A module's columns: `invoices.sheet.ts`

```ts
export const INVOICES_SHEET: Sheet = {
  resource: 'invoices',
  table: 'invoices',
  dto: CreateInvoiceDto,
  columns: [
    {
      name: 'amount',
      column: 'amount',
      kind: 'money',
      label: { ar: 'المبلغ', en: 'Amount' },
      required: true,
    },
    // …
  ],
};
```

A field added to the module gets its line here. A module written before this feature takes it in
three steps:

1. Write its `<module>.sheet.ts` in this shape.
2. Put `sheetProvider(INVOICES_SHEET)` in its module's `providers`: it takes imports now.
3. For the export and the web's buttons, generate a throwaway module and copy its `exportRows`, its
   `export` route and the page's two buttons.

## The API

```text
GET    /api/v1/spreadsheets/template?resource=invoices   an empty file to fill in
POST   /api/v1/spreadsheets/imports                      multipart: file, resource
GET    /api/v1/spreadsheets/imports/:id                  how it stands, then its preview and problems
PUT    /api/v1/spreadsheets/imports/:id/columns          match the columns and check the rows
GET    /api/v1/spreadsheets/imports/:id/problems         the refused rows, as Excel
POST   /api/v1/spreadsheets/imports/:id/confirm          save the good ones
DELETE /api/v1/spreadsheets/imports/:id                  give it up
```
