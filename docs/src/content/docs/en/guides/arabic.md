---
title: Arabic text
description: Search that finds a word however it is spelled, and input cleaned of what is pasted from chats, in the database and the code alike.
---

People write Arabic more than one way: «أحمد» and «احمد», «السيّارة» and «سياره», «مستشفى» and «مستشفي»,
digits as «١٢٣» or 123. Text copied from WhatsApp or a PDF carries direction marks and spaces nobody
can see. A project handles all of this in two places: search, and input.

## Search

Every list's search (accounts, organizations, roles, teams, members, invoices, the media, categories
and messages, and every module `make:module` writes) finds a word however it is spelled:

| Typed     | Finds           |
| --------- | --------------- |
| `احمد`    | أحمد العُتَيْبي    |
| `العتيبى` | أحمد العُتَيْبي    |
| `ساره`    | سارة            |
| `٢٠٢٦`    | INV-2026-000001 |

**How:**

1. **A database function:** `rawasi_search_key(text)`. It folds the hamza seats (أ إ آ ٱ → ا),
   taa marbuta (ة → ه), alef maqsura and the Persian ya (ى ی → ي) and kaf (ک → ك); removes tashkeel,
   tatweel and invisible marks; makes Arabic digits Latin and Latin letters lower case; and turns
   punctuation into a space.
2. **A column the database keeps:** each table people search has `search_text`
   (`GENERATED ALWAYS AS (rawasi_search_key(…)) STORED`). The code never writes it, so no place that
   changes a record can forget it.
3. **The same function in the code:** the repository matches
   `{ searchText: { contains: searchKey(search) } }`, with `searchKey` from `@rawasi/shared`.

Both are built from the same character lists, with nothing taken from the database's collation, and
`search-key.e2e-spec.ts` checks that they agree character for character.
[MySQL and MariaDB](../databases/) take no function in a generated column: there the column carries
the same steps as one expression, written by `mysqlSearchKey`.

**A new table to search:** a generated module gets all of this. For a table you write yourself, in
PostgreSQL:

```sql
ALTER TABLE "customers"
    ADD COLUMN "search_text" TEXT GENERATED ALWAYS AS (rawasi_search_key("name" || ' ' || coalesce("email", ''))) STORED;
```

In `schema.prisma`, the column with the expression `prisma db pull` prints, or Prisma sees a
difference:

```prisma
searchText String? @default(dbgenerated("rawasi_search_key(((name || ' '::text) || COALESCE(email, ''::text)))")) @map("search_text")
```

In MySQL and MariaDB this prints the column's expression for the migration (`LONGTEXT GENERATED
ALWAYS AS (…) STORED`), and the field in `schema.prisma` is
`searchText String? @map("search_text") @db.LongText`:

```bash
node -p "require('@rawasi/shared').mysqlSearchKey('CONCAT(name, \' \', COALESCE(email, \'\'))')"
```

## Input

Every text reaching the API, in the body, the query and the path, is cleaned before it is validated
(`cleanInput` in `configureApp`):

- **Invisible marks:** direction marks (RLM, LRM, RLE…), zero-width spaces and the BOM are removed.
  «أحمد» with a mark stuck to it is «أحمد», and an email pasted with a hidden mark is known as taken.
- **Spaces:** at the start and end are removed.
- **Digits:** a value made only of digits and their marks (an amount, a mobile, a date, a code) gets
  Latin digits: «١٢٬٥٠٠٫٧٥» reads 12,500.75 and «٢٠٢٦-١٢-١٩» reads 2026-12-19. Text with letters is
  left as it is.
- **Passwords:** never touched, nor anything under a key with `secret` in it.

`cleanText`, `latinNumeric` and `searchKey` are in `@rawasi/shared` for anything outside a request
(importing a file, say).

## Order

A plain order (`.sort()`, and a database with its defaults) goes by code point: «10» before «9»,
Latin before Arabic, «Zaid» before «adam», «أحمد» far from «احمد». A project sorts the way people
read:

| Plain order                                           | Arabic order                                          |
| ----------------------------------------------------- | ----------------------------------------------------- |
| 10, 9, Zaid, adam, آمنة, أحمد, إبراهيم, ابراهيم, احمد | 9, 10, آمنة, إبراهيم, ابراهيم, أحمد, احمد, adam, Zaid |

- **In the database:** the `rawasi_ar` collation (ICU's Arabic, numbers by value) on the name
  columns lists sort by: accounts, roles, organizations, teams, categories, page and post titles,
  and every `string` field of a module `make:module` writes. Comparing stays exact («أحمد» ≠
  «احمد»), so unique indexes are unchanged. MySQL and MariaDB have no such collation: lists go by
  the search text there, so «أحمد» is beside «احمد», but «10» comes before «9» and Latin before
  Arabic. `byName()` in `src/database/engine.ts` writes each database's order.
- **In the code:** `compareArabic` from `@rawasi/shared`: `names.sort(compareArabic)`.

## Other helpers

- **A number with its noun** in text written on the server (an email, an SMS) without i18next:
  `formatCount(n, { one: 'يوم واحد', two: 'يومان', few: '{n} أيام', many: '{n} يومًا', other: '{n} يوم' })`
  gives «يوم واحد», «يومان», «3 أيام», «11 يومًا», «100 يوم».
- **Cutting text** without breaking it: `truncateText(text, 40)` never parts a letter from its
  tashkeel or splits an emoji, which `slice` does.
- **An Arabic file name in a download:** `contentDisposition('فاتورة.pdf')` from `@rawasi/server`.
  Writing `filename="…"` by hand makes Node throw `ERR_INVALID_CHAR` at the first Arabic letter.
