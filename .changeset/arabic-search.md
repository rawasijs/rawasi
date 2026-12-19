---
'@rawasi/shared': minor
'@rawasi/nest-common': minor
'@rawasi/make': minor
'create-rawasi': minor
---

Arabic search and input.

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
