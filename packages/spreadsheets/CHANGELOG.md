# @rawasi/spreadsheets

## 0.37.0

### Patch Changes

- @rawasi/shared@0.37.0

## 0.36.0

### Patch Changes

- @rawasi/shared@0.36.0

## 0.35.0

### Patch Changes

- Updated dependencies [dbb53c5]
- Updated dependencies [ea0e800]
  - @rawasi/shared@0.35.0

## 0.34.0

### Patch Changes

- Updated dependencies [73f426c]
  - @rawasi/shared@0.34.0

## 0.33.0

### Patch Changes

- Updated dependencies [3ded8b3]
- Updated dependencies [3ded8b3]
  - @rawasi/shared@0.33.0

## 0.32.1

### Patch Changes

- @rawasi/shared@0.32.1

## 0.32.0

### Patch Changes

- @rawasi/shared@0.32.0

## 0.31.0

### Minor Changes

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

### Patch Changes

- Updated dependencies [b407afd]
  - @rawasi/shared@0.31.0

## 0.30.0

### Patch Changes

- Updated dependencies [85167cc]
  - @rawasi/shared@0.30.0

## 0.29.0

### Patch Changes

- Updated dependencies [ad5c23e]
- Updated dependencies [1e4c12c]
  - @rawasi/shared@0.29.0

## 0.28.0

### Patch Changes

- @rawasi/shared@0.28.0

## 0.27.0

### Patch Changes

- @rawasi/shared@0.27.0

## 0.26.0

### Patch Changes

- Updated dependencies [30ad3f9]
  - @rawasi/shared@0.26.0

## 0.25.0

### Patch Changes

- @rawasi/shared@0.25.0

## 0.24.0

### Patch Changes

- @rawasi/shared@0.24.0

## 0.23.0

### Patch Changes

- @rawasi/shared@0.23.0

## 0.22.0

### Patch Changes

- @rawasi/shared@0.22.0

## 0.21.0

### Patch Changes

- @rawasi/shared@0.21.0

## 0.20.0

### Patch Changes

- @rawasi/shared@0.20.0

## 0.19.0

### Patch Changes

- Updated dependencies [b5ebdd1]
- Updated dependencies [2d5849a]
  - @rawasi/shared@0.19.0

## 0.18.0

### Patch Changes

- @rawasi/shared@0.18.0

## 0.17.0

### Patch Changes

- @rawasi/shared@0.17.0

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

### Patch Changes

- Updated dependencies
  - @rawasi/shared@0.16.0
