---
title: Arabic text
description: Search that finds a word however it is spelled and a name in either language, and input cleaned of what is pasted from chats, in the database and the code alike.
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

## A name in either language

Spelling alone does not find a name written in the other language: `Mohammed Alotaibi` and «محمد
العتيبي» share no letter. So the database keeps how each name sounds beside it, and the same search
finds it in either language, with no search engine beside the database:

| Typed               | Finds                                           |
| ------------------- | ----------------------------------------------- |
| `Mohammed Alotaibi` | محمد العتيبي, Mohamed Al-Otaibi                 |
| `خالد`              | Khalid, Khaled                                  |
| `abdulrahman`       | عبد الرحمن, عبدالرحمن, Abdul Rahman             |
| `Wahat Alnada`      | شركة واحة الندى للمقاولات                       |
| `alhar`             | الحربي, Alharbi (while it is still being typed) |

**Where:** in every list of people's or companies' names: accounts, members, a team's members,
organizations, the site's messages, the buyer on an invoice, WhatsApp customers, and every module
`make:module` writes with a name in it.

**How the generator knows a name:** it is any `string` called `name` or ending in `Name`, with a
language or without (`customerName`, `nameAr`, `companyNameEn`). When a field is a name and is not
called one, give it the type `name`:

```bash
pnpm rawasi make:module trips --fields "driver:name plate:string startsAt:datetime"
```

**How it works:** as the search above: a database function (`rawasi_sound_key`) writes the name as it
sounds, the database keeps a column with it (`sound_text`), and `nameSearch(search)` in
`src/database/name-search.ts` looks in both columns. The steps come from
[`@rawasi/arabic`](https://github.com/rawasijs/rawasi/tree/main/packages/arabic), and
`sound-key.e2e-spec.ts` checks that the database and the code agree.

**A table you write yourself,** in PostgreSQL: the column in the migration, from the fields that hold
the name:

```sql
ALTER TABLE "customers"
    ADD COLUMN "sound_text" TEXT GENERATED ALWAYS AS (rawasi_sound_key("name" || ' ' || coalesce("name_en", ''))) STORED;
```

The field in `schema.prisma` (with `searchText` beside it, as above):

```prisma
soundText String? @default(dbgenerated("rawasi_sound_key(((name || ' '::text) || COALESCE(name_en, ''::text)))")) @map("sound_text")
```

And the search in the repository, with what else is looked in:

```ts
OR: [...nameSearch(search), { number: { contains: search } }],
```

In MySQL and MariaDB this prints the column's expression (`LONGTEXT GENERATED ALWAYS AS (…) STORED`),
and the field is `soundText String? @map("sound_text") @db.LongText`:

```bash
node -p "require('@rawasi/arabic').mysqlSoundKey('CONCAT(name, \' \', COALESCE(name_en, \'\'))')"
```

**A project made before this** takes it in three steps. After them `make:module` writes it by itself,
and the tables it has already are as above:

1. The packages at their newest version, and this one with them:

   ```bash
   pnpm -r update --latest '@rawasi/*'
   pnpm --filter ./apps/api add @rawasi/arabic
   ```

2. The function, in a migration of its own before any column (MySQL and MariaDB need none). From
   `apps/api`, this prints it:

   ```bash
   node -p "require('@rawasi/arabic').SOUND_KEY_SQL"
   ```

3. [`name-search.ts`](https://github.com/rawasijs/rawasi/blob/main/templates/monorepo/apps/api/src/database/name-search.ts),
   in `apps/api/src/database`.

**What to know:**

- **How well it finds:** on 175 names, families and cities written down before the rules were run on
  them, the rules alone found 97% of the spellings between the two languages. A list of 920 names in
  the package covers most of the rest.
- **Close names come along:** English does not write long vowels apart, so `Omar` also finds `Ammar`
  written in English, and not «عمار».
- **A big table in PostgreSQL** (tens of thousands and more) is worth an index: a page out of 200,000
  names then takes a few milliseconds.

  ```sql
  CREATE EXTENSION IF NOT EXISTS pg_trgm;
  CREATE INDEX "customers_sound_text_idx" ON "customers" USING gin ("sound_text" gin_trgm_ops);
  ```

- **What it costs:** about a tenth of a millisecond for each record written. It shows only when a big
  file is imported: a million rows take one to two minutes longer.

- **The column is made with the steps in your project.** A release of the package that changes them
  says so in its notes, and `sound-key.e2e-spec.ts` fails after the update: put the new function in a
  migration and make the column again.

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

## People's names

«عبد الله محمد» is two names, not three, so `name.split(' ')[0]` gives «عبد». From `@rawasi/arabic`:

- **The parts of a name:** `firstName('عبد الله محمد العتيبي')` is «عبد الله», `shortName` is «عبد الله
  العتيبي», `nameInitials` is «ع ع» for a picture's place, and `splitName` gives every part, without the
  title («د.», «م/»).
- **The name in the other language:** `suggestEnglishName('محمد العتيبي')` fills the field with
  `Mohammed Alotaibi` for the person to correct, and `suggestArabicName` the other way. A name they do
  not know gives `null`, not a guess.
- **Are two names one person's?** `sameName('محمد عبدالله العتيبي', 'MOHAMMED A ALOTAIBI')`: the sender on
  a bank statement and a customer, or two records that repeat. A hint someone confirms, not proof.
- **A list on the page** (a picker, a command menu): `listSearch(items, (c) => [c.name, c.nameEn])` puts
  the closest first in either language, and understands a keyboard left on the other one (`lpl]` is
  «محمد»); `highlight` marks what matched in the text.

## Other helpers

- **Text whose encoding broke,** from an old system or a CSV file: `repairText('Ù…Ø­Ù…Ø¯')` and
  `repairText('ãÍãÏ')` are «محمد», and good text stays as it is. From `@rawasi/arabic`.
- **A Hijri date** as people write it: `parseHijri('15 رمضان 1447 هـ')`, then `fromHijri` gives the
  Gregorian date to keep (`2026-03-04`), and `formatHijri` shows it in Hijri. From `@rawasi/shared`.
- **A number with its noun** in text written on the server (an email, an SMS) without i18next:
  `formatCount(n, { one: 'يوم واحد', two: 'يومان', few: '{n} أيام', many: '{n} يومًا', other: '{n} يوم' })`
  gives «يوم واحد», «يومان», «3 أيام», «11 يومًا», «100 يوم».
- **Cutting text** without breaking it: `truncateText(text, 40)` never parts a letter from its
  tashkeel or splits an emoji, which `slice` does. To fit a column or a log, `cutText(text, 500)`:
  the database refuses half an emoji.
- **An Arabic file name in a download:** `contentDisposition('فاتورة.pdf')` from `@rawasi/server`.
  Writing `filename="…"` by hand makes Node throw `ERR_INVALID_CHAR` at the first Arabic letter.
