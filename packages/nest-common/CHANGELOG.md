# @rawasi/nest-common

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

### Minor Changes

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
