Names and text in Arabic and English: import these, never write a transliteration or a fuzzy match by
hand, and never add a search engine for it.

- **A name found in either language** («محمد العتيبي» from "Mohammed Alotaibi" and back): a
  `sound_text` column the database generates, with `rawasi_sound_key(…)` in Postgres (`SOUND_KEY_SQL`,
  in a migration) or the expression `mysqlSoundKey(sql)` writes for MySQL and MariaDB. Search it with
  `soundTerms(search)`: a list of keys for each word, a row must contain any key of **every** list
  (`AND: terms.map((keys) => ({ OR: keys.map((key) => ({ soundText: { contains: key } })) }))`), beside
  `searchText: { contains: searchKey(search) }`, not in its place. Never trim a key: its spaces say
  where a word starts and ends. On a big Postgres table, a `gin_trgm_ops` index. When the project has
  `apps/api/src/database/name-search.ts`, both are there: `OR: [...nameSearch(search)]`, and
  `make:module` writes the column for a field that is a name.
- `soundTerms(search, { wide: true })` only as a second try, when the first found nothing.
- `SOUND_KEY_SQL` goes in a migration as it is. A new version of it needs a migration that replaces
  the function and makes the column again.
- **A list in memory** (a picker, a menu): `listSearch(items, textOf)` once per list (`useMemo`),
  then call what it returns for each letter typed. `highlight(text, search)` gives parts to draw with
  `<mark>`: never `dangerouslySetInnerHTML`.
- **A person's name:** `firstName`, `shortName`, `nameInitials`, `splitName`; never
  `name.split(' ')[0]` («عبد الله» is one name) or the first letters of two words.
- `suggestEnglishName` / `suggestArabicName` fill a field the person can correct; `null` means leave
  it empty. Never overwrite what someone typed, and never use it for a passport's name.
- `sameName(a, b)` is a hint to show beside two records: never merge, pay or grant anything on it.
- `swapKeyboard(search)` for a search that found nothing; `repairText(cell)` on text imported from an
  old system or file, before it is saved.
