# @rawasi/arabic

A customer saved as «محمد العتيبي» is searched for as "Mohammed Alotaibi", and the other way round.
This package makes the database find both: one generated column in Postgres, MySQL or MariaDB, with
no search engine beside it. And what else Arabic names and text ask of an app: a name's parts and its
English spelling, lists filtered as one types, a keyboard left on the other language, and text whose
encoding was broken.

Pure functions for Node, the browser and React Native.

```bash
pnpm add @rawasi/arabic
```

## A name, found in either language

| Typed               | Finds                                                           |
| ------------------- | --------------------------------------------------------------- |
| `Mohammed Alotaibi` | محمد العتيبي, Mohamed Al-Otaibi, محمد بن سعد العتيبي            |
| `خالد`              | Khalid, Khaled, خالد                                            |
| `abdulrahman`       | عبد الرحمن, عبدالرحمن, Abdul Rahman, Abdel-Rahman               |
| `nour eldin`        | نور الدين, نورالدين, Noureddine                                 |
| `Wahat Alnada`      | شركة واحة الندى للمقاولات                                       |
| `alhar`             | الحربي, Alharbi, Al Harbi (found while it is still being typed) |

The database keeps how a name sounds (`محمد العتيبي` is `MHMD ATYBY`, and "Mohammed Alotaibi" has
those among its keys), and `soundTerms` says what to look for there. A project from
`npm create rawasi` has this in every list of names, and `rawasi make:module` writes it into a new
one. By hand:

**The column.** In a Postgres migration, put the function
(`node -p "require('@rawasi/arabic').SOUND_KEY_SQL"` prints it), then:

```sql
ALTER TABLE customers ADD COLUMN sound_text text
  GENERATED ALWAYS AS (rawasi_sound_key(name || ' ' || coalesce(name_en, ''))) STORED;

-- worth it from some tens of thousands of rows
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX customers_sound_text_idx ON customers USING gin (sound_text gin_trgm_ops);
```

MySQL 8 and MariaDB 10.6 take no function in a generated column, so there it is one expression:

```ts
mysqlSoundKey("CONCAT(name, ' ', COALESCE(name_en, ''))"); // the same one for both
// ALTER TABLE customers ADD COLUMN sound_text LONGTEXT GENERATED ALWAYS AS (…) STORED
```

**The search.** Every word typed must be there, by any of its keys. Beside `searchKey` of
[`@rawasi/shared`](https://github.com/rawasijs/rawasi/tree/main/packages/shared), which finds a part
of a word, a phone or an email:

```ts
import { soundTerms } from '@rawasi/arabic';
import { searchKey } from '@rawasi/shared';

prisma.customer.findMany({
  where: {
    OR: [
      { searchText: { contains: searchKey(search) } },
      {
        AND: soundTerms(search).map((keys) => ({
          OR: keys.map((key) => ({ soundText: { contains: key } })),
        })),
      },
    ],
  },
});
```

In Postgres' own SQL, `sound_text LIKE ANY ($1)` for each word, with ``keys.map((key) => `%${key}%`)``.
`soundsLike(text, search)` gives the same answer without a database. The steps in a project on Prisma,
its schema included, are in
[the guide](https://rawasijs.github.io/rawasi/en/guides/arabic/#a-name-in-either-language).

**How well.** On 175 names, families and cities, written down before the rules were run on them, the
rules alone found 97% of the Arabic and English spellings from each other. A list of 920 names in
the package covers most of the rest, and keeps what is found close to what was meant. The function
and the code are made from one list of steps, and the tests compare them on each database, text by
text.

**What it costs.** About 0.1 ms for each row written. In a table of 200,000 people on Postgres, a
page of results took 1 to 3 ms with the index, and up to 150 ms without it. MySQL and MariaDB have no
such index: up to 110 ms in 60,000 rows.

**What to know.**

- English does not write long vowels apart, so close names come along: "Omar" also finds "Ammar"
  written in English (not «عمار»). A name in the list is looked up as that name: "Ali" does not find
  «إلياس», unless you ask with `soundTerms(search, { wide: true })`, for a second try when the first
  found nothing.
- The column belongs to the function in your migration. A release that changes `SOUND_KEY_SQL` says
  so: replace the function and make the column again. One test in your project keeps you sure:
  `SELECT rawasi_sound_key($1)` is `soundKey($1)`.

## A list in memory

A picker, a command menu, the rows already on the page. What is spelled so comes first, then what
sounds so. When there is nothing, it looks for what was meant: the same keys with the keyboard on the
other language, then every way the words can be read.

```tsx
const find = useMemo(() => listSearch(customers, (c) => [c.name, c.nameEn, c.phone]), [customers]);

find('khaled', 20).map((customer) => (
  <li key={customer.id}>
    {highlight(customer.name, 'khaled').map((part, i) =>
      part.match ? <mark key={i}>{part.text}</mark> : part.text,
    )}
  </li>
));
```

`highlight` marks the text as it is written: «احمد» marks «أَحْمَد», tashkeel and all.

## The parts of a name

```ts
splitName('عبد الله بن محمد آل سعود'); // ['عبد الله', 'بن محمد', 'آل سعود']
splitName('Dr. Abdul Rahman Nour El-Din'); // ['Abdul Rahman', 'Nour El-Din']
firstName('عبد الله محمد العتيبي'); // 'عبد الله', not «عبد»
shortName('محمد بن سلمان بن عبدالعزيز آل سعود'); // 'محمد آل سعود'
nameInitials('عبد الله محمد العتيبي'); // 'ع ع' for a picture's place
nameInitials('Abdullah Al-Otaibi'); // 'AO'
```

Fill the other language's field for a person to correct; `null` when a name is not in the list,
because a guess would be wrong more often than it helps:

```ts
suggestEnglishName('عبد الله محمد العتيبي'); // 'Abdullah Mohammed Alotaibi'
suggestArabicName('Mohammed Al-Otaibi'); // 'محمد العتيبي'
```

Whether two names can be one person's (a bank transfer's sender and a customer, two records to
merge). A hint for someone to confirm, never proof of who a person is:

```ts
sameName('محمد عبدالله العتيبي', 'MOHAMMED A ALOTAIBI'); // true
sameName('محمد العتيبي', 'ALOTAIBI, MOHAMMED'); // true
sameName('محمد العتيبي', 'Mahmoud Alotaibi'); // false
```

## The keyboard on the other language

```ts
swapKeyboard('lpl]'); // 'محمد'
swapKeyboard('اثممخ'); // 'hello'
```

For a search that found nothing: try it once more with this.

## Text that came out broken

Arabic saved in one encoding and read in another, from an old system or a CSV opened in Excel:

```ts
repairText('Ù…Ø­Ù…Ø¯'); // 'محمد' (UTF-8 read as windows-1252)
repairText('ãÍãÏ'); // 'محمد' (windows-1256 read as windows-1252)
repairText('ŸÖÿ≠ŸÖÿØ'); // 'محمد' (UTF-8 read by Excel on a Mac)
```

Also when it was broken twice, or a word at a time. Text that is not broken comes back as it was, so
it can run over a whole file. "????" lost its letters for good.

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
