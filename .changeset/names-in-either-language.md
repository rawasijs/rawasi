---
'create-rawasi': minor
'@rawasi/make': minor
---

A new project finds a name in either language, on PostgreSQL, MySQL and MariaDB: «خالد العتيبي» from
"Khaled Alotaibi", and back.

- **The starter:** the search of accounts, members, a team's members, organizations, the site's messages,
  an invoice's buyer and WhatsApp's customers looks by how the name sounds too (`@rawasi/arabic`: a
  `sound_text` column the database keeps, `nameSearch(search)` in `src/database/name-search.ts`). A
  person's initials know that «عبد الله» is one name. And `GET /organization` and the site's messages no
  longer answer with the column their search is kept in.
- **`make:module`** writes the same for a field that is a name: a `string` called `name` or ending in
  `Name` (`customerName`, `nameEn`), or one of the new type `name` (`driver:name`), with an e2e test that
  finds it in the other language.
- **A project made before** changes nothing by itself, and `make:module` writes there what it wrote. To
  take it, three steps: <https://rawasijs.github.io/rawasi/en/guides/arabic/#a-name-in-either-language>.
- **The web app's tests** have 20 s each, as the phone app's do: on a busy CI runner the longest could pass
  Vitest's 5 s, and failed at random.
