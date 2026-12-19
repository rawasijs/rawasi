---
'@rawasi/spreadsheets': minor
'@rawasi/make': minor
'create-rawasi': minor
'@rawasi/shared': patch
---

Every generated list goes out as an Excel or CSV file, and comes in from one.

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
