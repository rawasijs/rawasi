# @rawasi/shared

## 0.38.0

No changes in this release.

## 0.37.0

No changes in this release.

## 0.36.0

No changes in this release.

## 0.35.0

### Minor Changes

- dbb53c5: A mobile from any country: `normalizePhone` keeps a Saudi one as `normalizeSaudiMobile` does and takes any other written with its code (`+971 50 123 4567`, `00971…`), and `@IsPhone()` checks and stores it so in a DTO. `@rawasi/marketing/server` reads visitors' numbers with it, so a platform is told of a visitor from another country by the right number. `whatsappNumber` gives the `wa.me` number of another country’s number too, not of a Saudi mobile only.
- ea0e800: A request no longer fails on what a database cannot keep, or on what no form sends: it is cleaned, or refused with a 400 that names the field.
  
  - `cleanText` takes out U+0000 and half an emoji: PostgreSQL refuses the one in any text and Prisma the other, so a visitor who asked for `/%00` was answered with a 500. `cutText` cuts a text to fit a column or a log without leaving half an emoji at its end, and the delivery log, the conversations' titles and the files' names use it.
  - `cleanInput` answers a body nested more than a hundred levels deep with a 400 instead of running out of stack, and a list's `page` past what a database counts to is refused.
  - `@IsOmittable()`: a field that may be left out, never null. `@IsOptional()` lets null through, and a change then met a column that cannot be empty. `UuidLookupQueryDto` is a picker's query whose `includeIds` are uuids.
  - The generated modules refuse null for what a record must have, and an id that is none in their pickers. In a module made before, write `PartialType(CreateInvoiceDto, { skipNullProperties: false })` in its update DTO, and `UuidLookupQueryDto` in its controller's `lookup`.
  - New projects have a test that asks every route of the API's document such questions, those of the modules added later too.

## 0.34.0

### Minor Changes

- 73f426c: New package `@rawasi/arabic`: Arabic names and text, for Node, the browser and React Native.
  
  - **A name found in either language, by the database itself:** «محمد العتيبي» from "Mohammed Alotaibi"
    and back, «خالد» from "Khalid" and "Khaled", «واحة الندى» from "Wahat Alnada", also while it is still
    being typed. One generated column holds how the name sounds: `SOUND_KEY_SQL` (the function
    `rawasi_sound_key`) in Postgres, `mysqlSoundKey(sql)` in MySQL 8 and MariaDB 10.6;
    `soundTerms(search)` says what to look for in it, and `soundsLike(text, search)` answers the same
    without a database.
  - **A list in memory:** `listSearch(items, textOf)` puts the closest first in either language and
    understands a keyboard left on the other one; `highlight(text, search)` gives the parts to mark.
  - **People's names:** `splitName`, `firstName`, `shortName` and `nameInitials` know that «عبد الله» is
    one name; `suggestEnglishName` and `suggestArabicName` fill the other language's field from a list of
    920 names; `sameName` says whether two names can be one person's.
  - `swapKeyboard` («lpl]» is «محمد»), and `repairText` for text saved in one encoding and read in another
    («Ù…Ø­Ù…Ø¯» and «ãÍãÏ» are «محمد»).
  
  `@rawasi/shared`: Hijri dates the other way: `fromHijri` gives the civil date of an Umm al-Qura one
  (1300 to 1600), `parseHijri` reads one as people write it («15/9/1447», «15 رمضان 1447 هـ»), and
  `daysInHijriMonth`.

## 0.33.0

### Minor Changes

- 3ded8b3: A project runs on PostgreSQL, MySQL or MariaDB, chosen when it is made. A table is described once, in `schema.prisma`, and its migration is written in the project's own database's SQL.
  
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
- 3ded8b3: `cleanText` makes plain letters of the shapes a PDF is copied with: «ﺃﺣﻤﺪ» becomes «أحمد», so a name pasted from one is found and compared as it is typed. Signs written as one letter («ﷺ») stay.

## 0.32.1

No changes in this release.

## 0.32.0

No changes in this release.

## 0.31.0

### Patch Changes

- b407afd: Every generated list goes out as an Excel or CSV file, and comes in from one.
  
  - `@rawasi/spreadsheets`:
    - `readSheet` reads `.xlsx` and CSV row by row, with the line numbers Excel shows, so a file of a million rows is never whole in memory. CSV in UTF-8, UTF-16 or what Excel saves on an Arabic Windows.
    - `sheetChunks` writes either kind row by row from a module's `SheetField`s, and `templateChunks` an empty workbook with lists to pick from and a guide.
    - `matchColumns` finds columns by their Arabic or English name however spelled; `readCell` reads a cell as its field (Arabic digits, riyals, `15/01/2026`, «نعم», a label) or says what is wrong.
    - `exceljs` is no longer needed, for `writeXlsx` either: take it out if nothing else uses it.
  - The starter has a new feature, `spreadsheets` (`pnpm rawasi add spreadsheets` in a project made before it): a person uploads a file, matches its columns, reviews the rows and the problems by line, then saves the good ones, all or none. Rows are checked by the module's create DTO in a background job. Two new permissions, `spreadsheets:import` and `spreadsheets:export`.
  - `@rawasi/make`:
    - `make:module` writes `<module>.sheet.ts`, `GET /<module>/export` and their tests in a project with the feature, and takes `--labels-ar` for the files' headers.
    - `make:page` puts export and import above the list, and shares its labels with the files.
  - `@rawasi/shared`: `isCivilDate` answers false for a month or day that does not exist (`2026-13-45`) instead of throwing.
  - A project with attachments and no organizations passes its own linter and e2e tests.

## 0.30.0

### Minor Changes

- 85167cc: Arabic order, counts and cuts, and Arabic download names.
  
  - `@rawasi/shared`:
    - `compareArabic` (9 before 10, «أحمد» beside «احمد», Arabic before Latin) and `ARABIC_COLLATION_SQL`, the `rawasi_ar` collation for Postgres.
    - `arabicPlural` and `formatCount` («3 أيام», «11 يومًا») without Intl.PluralRules, which Hermes lacks.
    - `truncateText`, which never parts a letter from its tashkeel or splits an emoji.
  - `@rawasi/server`: `contentDisposition`, moved down from `@rawasi/storage` (which re-exports it).
  - `@rawasi/make`:
    - A module's `string` columns sort with `rawasi_ar`.
    - Its migration creates the collation and the search function itself (both safe to repeat), so a project started before them still migrates.
  - The starter:
    - Account, role, organization, team, category and title columns sort with `rawasi_ar`.
    - The invoice downloads use `contentDisposition`.

## 0.29.0

### Minor Changes

- ad5c23e: Mixed-direction text and Arabic SMS.
  
  - `@rawasi/shared`: `isolate(value, direction)`, `needsIsolation` and `textDirection`. A value with Latin letters or a leading sign in Arabic («INV-2026-000001», «+966…»), or Arabic in English, is wrapped in FSI … PDI. Links, email addresses, numbers and same-direction words are left alone.
  - `@rawasi/notify`:
    - The Notifier isolates the values it puts into a message (FSI … PDI in text, `<bdi>` in HTML), on by default (`isolateValues: false` turns it off). `renderText` takes the text's direction.
    - `smsLength(text)` gives an SMS's encoding and the messages it costs (UCS-2, 70 then 67, for any Arabic).
    - Each SMS delivery records its `segments`, and `smsMaxSegments` refuses a longer one (`sms_too_long`).
  - The starter:
    - Keeps `segments` in the message log and shows it.
    - Takes `SMS_MAX_SEGMENTS`.
- 1e4c12c: Arabic search and input.
  
  - `@rawasi/shared`:
    - `searchKey` and `SEARCH_KEY_SQL` (`rawasi_search_key(text)` for Postgres) are one definition in two places, built from the same character lists (no collation involved). A generated `search_text` column and `contains: searchKey(q)` meet: «احمد» finds «أحمد», «سياره» finds «السيّارة».
    - `cleanText` removes the direction marks and zero-width spaces of pasted text.
    - `latinNumeric` gives Latin digits to a value made of digits.
    - `normalizeArabic` now reads presentation forms (NFKC), the Persian ya and kaf, and invisible marks (removed, not a space). It lower-cases Latin letters only, and treats every character outside its explicit punctuation list as part of a word.
  - `@rawasi/nest-common`: `setupApp({ cleanInput: true })` (`CleanInputPipe`, `cleanInput`) cleans every request's text before validation; passwords and secrets are left as typed.
  - The starter:
    - Searches every list through `search_text`: accounts, organizations, roles, teams, members, invoices, media, categories and messages, and the WhatsApp contact names.
    - Cleans its input.
    - `make:module` gives each module with `string` fields the same search.

## 0.28.0

No changes in this release.

## 0.27.0

No changes in this release.

## 0.26.0

### Patch Changes

- 30ad3f9: `rawasi ai:install` / `ai:update [--check]`: what AI coding tools read in a project, each in its
  own format (Claude Code: a marked block in CLAUDE.md and skills in `.claude/skills` for the
  features the project has; AGENTS.md beside each CLAUDE.md; Cursor's `.cursor/rules`; Copilot's
  instructions), from the project's CLAUDE.md files and the guidelines of the @rawasi packages
  installed, at their versions. What the project wrote itself is never touched. create-rawasi asks
  which tools (`--ai`) and writes them once installed; the starter has `pnpm ai:update`.
  
  Each package now ships `ai/guidelines.md`: how it is meant to be used, for an AI coding tool.

## 0.25.0

No changes in this release.

## 0.24.0

No changes in this release.

## 0.23.0

No changes in this release.

## 0.22.0

No changes in this release.

## 0.21.0

No changes in this release.

## 0.20.0

No changes in this release.

## 0.19.0

### Minor Changes

- b5ebdd1: New package `@rawasi/nest-organizations`: organizations for a NestJS app. Its
  `OrganizationAccessChecker` (provided as `ACCESS_CHECKER` by `OrganizationAccessModule`) makes every
  route that names an organization key act in the organization sent in `x-organization-id`: the
  caller's role there gives its keys (an owner every one), their platform role's keys count in every
  organization (the people who run the app), platform keys come only from the platform role, and an
  API key bound to an organization never holds more than its maker does there. It answers
  `ORGANIZATION_REQUIRED`, `ORGANIZATION_NOT_MEMBER`, `ORGANIZATION_SUSPENDED` and
  `ORGANIZATION_NOT_FOUND`. `@ActiveOrganization()`, `@OrganizationId()`, `organizationOf(request)`
  and `currentOrganization()` give the organization to routes and services. The owner rules in one
  place: `checkNewMember`, `checkRoleChange` (an owner may step down while another remains),
  `checkRemoval`, `checkLeave`, `checkMemberLimit`, `cleanRoleKeys`, `checkGrantable` (nobody gives what they do not hold), `checkRoleDeletable`, and
  `defaultOrganizationRoles` (owners, a manager, a default member). `documentOrganizationHeader` adds
  the header to the OpenAPI document as a security scheme. The `OrganizationResolver` port, with its
  tables (`organizations`, `organization_roles`, `memberships`) in the Prisma and TypeORM templates.
  
  `@rawasi/shared`: a catalog resource may mark actions as `platform` (held only by the app's own
  staff); `platformKeys(catalog)` and `organizationKeys(catalog)` split them.
- 2d5849a: Saudi tools that every app ends up writing:
  
  - `amountInWords(halalas, locale)`: an amount in words for invoices, receipts and contracts, in
    Arabic with the number–noun rules («مائة وريال سعودي», «ألفا ريال سعودي», «أحد عشر ريالًا
    سعوديًا، وخمس وعشرون هللةً») or in English. Checked against arqam's reference on about 27,000
    amounts.
  - `normalizeSaudiId`, `isSaudiId(value, kind?)`, `saudiIdKind`: national ID (1…) and Iqama (2…)
    numbers, the check digit checked, Arabic-Indic digits and spaces accepted.
  - `normalizeSaudiIban`, `isSaudiIban`, `formatSaudiIban`: Saudi IBANs, mod 97 checked, printed in
    groups of four.
  - `isWorkingDay`, `addWorkingDays`, `countWorkingDays` (Friday and Saturday off by default, with
    the holidays you give) and `saudiHolidays(year)`: the Labor Law regulations' paid holidays —
    Founding Day, Eid al-Fitr from the day after 29 Ramadan, Eid al-Adha from the day of Arafah (four
    days each, by Umm al-Qura), National Day.
  - nest-common: `@IsSaudiId()` (or `@IsSaudiId('resident')`) and `@IsSaudiIban()`, which normalize
    the value like `@IsSaudiMobile()` and report the rules `isSaudiId` and `isSaudiIban`.

## 0.18.0

No changes in this release.

## 0.17.0

No changes in this release.

## 0.16.0

### Minor Changes

- First release as Rawasi, public on npm under the MIT license.
  
  **Breaking, for projects that used these packages before:** the packages are `@rawasi/*`; the
  starter's CLI is `create-rawasi` (`npm create rawasi@latest my-app`); the generator's command is
  `rawasi` (`pnpm rawasi make:module …`, `make:page`, `make:job`, `remove:module`, `vendor`), and
  the marker comments it writes at are `// rawasi:…`. Rename the imports, the scripts and the marker
  comments to move a project over.
  
  Installs need no registry token or `.npmrc`: the starter's Dockerfile and CI no longer take one,
  and `rawasi vendor` stays for keeping the packages in a repository instead.
