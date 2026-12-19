---
'@rawasi/shared': minor
'@rawasi/server': minor
'@rawasi/storage': patch
'@rawasi/make': minor
'create-rawasi': minor
---

Arabic order, counts and cuts, and Arabic download names.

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
