# @rawasi/shared

Money, amounts in words, formatting, dates, Hijri, working days and official holidays, Arabic text, Saudi mobiles, IDs and IBANs, ZATCA QR, national address, dashboard periods, contact matching, permissions, messages, contracts.

```bash
pnpm add @rawasi/shared
```

```ts
import {
  toHalalas,
  formatMoney,
  vatOf,
  formatDate,
  normalizeSaudiMobile,
  normalizePhone,
  createCan,
  zatcaQr,
} from '@rawasi/shared';

toHalalas('149.50'); // 14950  (parsed as text: no float errors)
formatMoney(14950, 'ar'); // "149.50 ر.س."  (Latin digits)
vatOf(11500); // 1500 (the 15% inside an inclusive total)
formatDate('2026-12-14T21:30:00Z', 'en'); // "15 December 2026" (read in Asia/Riyadh)
normalizeSaudiMobile('٠٥٥ ١٢٣ ٤٥٦٧'); // "+966551234567"
normalizePhone('00971 50 123 4567'); // "+971501234567": any country's, a Saudi mobile in its local forms too
createCan(user.permissions).can('tasks:update');
zatcaQr({ sellerName, vatNumber, timestamp, totalWithVat: 115000, vatTotal: 15000 }); // base64 for the QR
```

Amounts in words, for invoices, receipts and contracts (the Arabic keeps the number–noun rules):

```ts
amountInWords(125025); // "ألف ومائتان وخمسون ريالًا سعوديًا، وخمس وعشرون هللةً"
amountInWords(10100); // "مائة وريال سعودي"
amountInWords(200000); // "ألفا ريال سعودي"
amountInWords(125025, 'en'); // "one thousand two hundred fifty Saudi riyals and twenty-five halalas"
`فقط ${amountInWords(total)} لا غير`;
```

Saudi IDs and IBANs, as people type them (spaces, dashes, Arabic-Indic digits):

```ts
normalizeSaudiId('١٠١٢٣٤٥٦٧٢'); // "1012345672" (null when the check digit does not hold)
isSaudiId(iqama, 'resident'); // national ID (1…) or Iqama (2…), check digit checked
saudiIdKind('2456789011'); // "resident"
normalizeSaudiIban('sa03 8000 0000 6080 1016 7519'); // "SA0380000000608010167519" (mod 97 checked)
formatSaudiIban('SA0380000000608010167519'); // "SA03 8000 0000 6080 1016 7519"
```

Working days (Friday and Saturday off) and the official holidays of the Labor Law's regulations
(Founding Day, both Eids by Umm al-Qura, National Day):

```ts
const holidays = saudiHolidays(2026).map((h) => h.date); // add the days the ministry announces
addWorkingDays('2026-12-17', 3, { holidays }); // "2026-12-22": Thursday + 3 working days
countWorkingDays('2026-12-20', '2026-12-24', { holidays }); // 5: a leave, both ends counted
isWorkingDay('2026-03-20', { holidays }); // false: Eid al-Fitr
```

A permission catalog, one entry per resource, feeds the guards and the role editor. With
organizations (`@rawasi/nest-organizations`), `platform` marks the keys only the app's own staff
hold:

```ts
const CATALOG: PermissionResource[] = [
  {
    resource: 'invoices',
    label: { ar: 'الفواتير', en: 'Invoices' },
    actions: CRUD_ACTIONS,
    peopleOnly: ['delete'],
  },
  {
    resource: 'subscriptions',
    label: { ar: 'الاشتراك' },
    actions: ['view', 'manage'],
    platform: ['manage'],
  },
];
catalogKeys(CATALOG); // every key, checked for format and duplicates
peopleOnlyKeys(CATALOG); // ['invoices:delete']: never an API key
platformKeys(CATALOG); // ['subscriptions:manage']
organizationKeys(CATALOG); // the rest: what a role inside an organization may hold
```

Arabic search that finds «أحمد» for «احمد» and «السيّارة» for «سياره», the same in the database
and in the code:

```ts
import { SEARCH_KEY_SQL, searchKey, cleanText, latinNumeric } from '@rawasi/shared';

// a migration: the function, then a column Postgres keeps
//   ${SEARCH_KEY_SQL}
//   ALTER TABLE customers ADD COLUMN search_text text
//     GENERATED ALWAYS AS (rawasi_search_key(name || ' ' || coalesce(email, ''))) STORED;
db.customer.findMany({ where: { searchText: { contains: searchKey(q) } } });

cleanText(' أحمد\u200f '); // 'أحمد': pasted text without its direction marks, zero-width spaces, PDF letter shapes
latinNumeric('١٢٬٥٠٠٫٧٥'); // '12,500.75': a value made of digits, Latin; text with letters untouched
```

`searchKey` and `rawasi_search_key` are built from the same character lists (no collation's idea of
a letter), so they agree on any database. MySQL 8 and MariaDB 10.6 take no function in a generated
column: `mysqlSearchKey` writes the same thing as one expression.

```ts
// a MySQL migration
//   search_text TEXT GENERATED ALWAYS AS (${mysqlSearchKey('`name`')}) STORED
```

For a name in the other language («محمد العتيبي» from "Mohammed Alotaibi", and back), add
[`@rawasi/arabic`](https://github.com/rawasijs/rawasi/tree/main/packages/arabic) beside it.

Arabic order, counts and cuts, the same in Node, the browser and the phone:

```ts
names.sort(compareArabic); // 9 before 10, «أحمد» beside «احمد», Arabic before Latin
// Postgres: ARABIC_COLLATION_SQL, then `name TEXT COLLATE rawasi_ar`
formatCount(11, {
  one: 'يوم واحد',
  two: 'يومان',
  few: '{n} أيام',
  many: '{n} يومًا',
  other: '{n} يوم',
}); // '11 يومًا'
truncateText('محمّد 👨‍👩‍👧 …', 6); // never parts a letter from its tashkeel or splits an emoji
cutText(answer, 500); // for a column or a log: at most that long, never half an emoji
```

Hijri dates (Umm al-Qura), both ways and as people write them:

```ts
parseHijri('15 رمضان 1447 هـ'); // { year: 1447, month: 9, day: 15 }, also «15/9/1447», «١٤٤٧-٠٩-١٥»
fromHijri({ year: 1447, month: 9, day: 15 }); // '2026-03-04'; null for a day the month lacks
toHijri('2026-03-04'); // { year: 1447, month: 9, day: 15 }
formatHijri('2026-03-04', 'ar'); // '15 رمضان 1447 هـ'
daysInHijriMonth(1447, 9); // 30
```

Also: `formatCivilDate`, `businessInstant`, `normalizeArabic`,
`allocate` (split money without losing a halala), `formatSequence` (`INV-2026-000123`),
`distanceKm`, `paginated`, `BASE_ERROR_CODES`, `COMMON_MESSAGES` (ar/en UI words and error texts),
`validateNationalAddress` / `formatNationalAddress`, `resolvePeriod('lastMonth', now)` +
`previousPeriod` + `percentChange` (dashboards, in Riyadh time), `contactMatchKeys` and
`normalizeEmail` (finding duplicate customers and leads).

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
