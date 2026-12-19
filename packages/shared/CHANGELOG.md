# @rawasi/shared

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
