# @rawasi/seed

Arabic data to fill a database with: what an address is made of (the countries, and Saudi Arabia's
regions, governorates and cities), and made-up people, companies, addresses, numbers and texts that
read as real Arabic ones do, for development and tests.

Pure: no database, no HTTP, no clock. A project made by `create-rawasi` seeds its places from it
(`pnpm db:seed`) and fills itself with made-up records (`pnpm db:demo`).

```bash
pnpm add @rawasi/seed
```

## Places

```ts
import { COUNTRIES, SAUDI_REGIONS, SAUDI_GOVERNORATES, SAUDI_CITIES } from '@rawasi/seed';

COUNTRIES[0]; // every country and territory of ISO 3166-1
// { code: 'AD', iso3: 'AND', name: 'أندورا', nameEn: 'Andorra', nationality: 'أندوري', dialCode: '+376' }

SAUDI_REGIONS[0]; // the 13 regions, by their ISO 3166-2 code
// { code: 'SA-01', country: 'SA', name: 'منطقة الرياض', nameEn: 'Riyadh Region', capital: 'riyadh' }

SAUDI_GOVERNORATES[2]; // each region's governorates, the city it is governed from first
// { code: 'al-kharj', region: 'SA-01', name: 'الخرج', nameEn: 'Al Kharj', isRegionSeat: false, seat: 'al-kharj' }

SAUDI_CITIES[0]; // the cities, and the towns people know
// { code: 'riyadh', region: 'SA-01', governorate: 'riyadh', name: 'الرياض', nameEn: 'Riyadh', lat: 24.7136, lng: 46.6753 }
```

Each row points at its parent by `code`, and a code never changes once published: keep it in your
table, and find the row again by it.

```ts
for (const { capital, country, ...region } of SAUDI_REGIONS)
  await prisma.region.upsert({ where: { code: region.code }, create: region, update: region });

const sold = COUNTRIES.filter((c) => ['SA', 'AE', 'KW', 'BH', 'QA', 'OM'].includes(c.code));
const governorates = SAUDI_GOVERNORATES.filter((g) => !g.isRegionSeat); // without الرياض، بريدة، أبها…
```

- `nationality` is a man's: «سعودي». A woman's adds «ة» to each word that ends in «ي»: «سعودية»,
  «كورية جنوبية». It is null for a territory whose people hold another country's.
- `isRegionSeat` marks the city a region is governed from (مقر الإمارة): forms list it beside the
  governorates, though it is not one.
- Not every village is here: an app that needs one adds it to its own table.

The governorates, and the towns of each, follow [Saudipedia](https://saudipedia.com)'s lists as they
were in December 2026: 141, beside the 13 cities the regions are governed from. Other lists count
them differently, and new ones are made: [tell us](https://github.com/rawasijs/rawasi/issues) what is
missing. Where each city is comes from the
[Saudi National Address](https://www.npmjs.com/package/saudi-national-address) and
[Wikidata](https://www.npmjs.com/package/@geomelon/saudi-arabia), both CC0.

## Made-up data

```ts
import { ArabicFaker } from '@rawasi/seed';

const faker = new ArabicFaker('customers');

faker.person();
// { gender: 'female', name: 'رزان عبدالملك الجابري', firstName: 'رزان', familyName: 'الجابري',
//   nameEn: 'Razan Aljabri', email: 'razan.aljabri@example.com', mobile: '+966525769645' }
faker.company();
// { name: 'مؤسسة نخيل الصحراء لقطع الغيار', nameEn: 'Nakheel Alsahra Spare Parts Establishment',
//   activity: 'قطع الغيار', crNumber: '9382824161', vatNumber: '390371133200003' }
faker.address(); // a national address in a real city; faker.address(city) in that one
// { buildingNumber: '7467', street: 'شارع ابن خلدون', district: 'حي الملك فهد', city: 'ثار',
//   postalCode: '64243', additionalNumber: '3495', region: 'منطقة نجران', lat: 17.994, lng: 44.0866 }
faker.product(); // { name: 'ستائر', category: 'أثاث منزلي', price: 31500 } (halalas)
```

| What         | How                                                                                                                            |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| People       | `person(gender?)`, `personName(gender?)`, `jobTitle(gender?)`, `nationality(gender?)`, `department()`                          |
| Contact      | `mobile()` (`+96652…`), `email(nameEn?)` (at `example.com`)                                                                    |
| Numbers      | `nationalId('citizen' \| 'resident')`, `iban()`, `crNumber()`, `vatNumber()`: the length and the check digits of the real ones |
| Places       | `city(among?)`, `address(city?)`, `country(among?)`: large cities, and Saudi Arabia, more than the rest                        |
| Business     | `company()`, `brand()` («واحة الندى»), `product()`, `money(fromRiyals, toRiyals)` in halalas                                   |
| Texts        | `title()` («متابعة عرض السعر»), `note()`, `sentence()`, `paragraph(sentences?)`                                                |
| Dates        | `date(today, from, to)` (`YYYY-MM-DD`), `instant(now, from, to)`, `appointment(now, from, to)`: in days from the one given     |
| Lists        | `times(20, (i) => …)`, `distinct(3, () => faker.department())`, `pick(list)`, `sample(list, 3)`                                |
| Empty fields | `maybe(() => faker.note())`: null three times in ten, or `1 - chance`                                                          |

```ts
await prisma.customer.createMany({
  data: faker.times(25, () => {
    const person = faker.person(); // one person a row: the email is of the name beside it
    return {
      name: person.name,
      email: person.email,
      phone: person.mobile,
      city: faker.city().name,
      notes: faker.maybe(() => faker.note()),
      createdAt: faker.instant(now, -90, 0),
    };
  }),
});
```

`city` and `country` also pick from a list of yours: one region's cities, or your table's rows, so
the id and the address are of the same city:

```ts
const rows = await prisma.city.findMany({ select: { id: true, code: true } });
const ids = new Map(rows.map((row) => [row.code, row.id]));
const cities = SAUDI_CITIES.map((city) => ({ ...city, id: ids.get(city.code)! }));

const city = faker.city(cities);
const branch = { name: `فرع ${city.name}`, cityId: city.id, street: faker.address(city).street };
```

**The same every time.** The seed is a word or a whole number, and the same seed gives the same data
on every run and every computer, so screens, tests and screenshots do not change. A table filled from
a faker of its own keeps its rows whatever is filled before it. A newer version of the package may
give others: never write a test that expects a name.

**One of its own.** Emails, mobiles, IDs, IBANs, registration numbers and company names never repeat
in one faker, so a unique column takes them: fill one table (or all the accounts) from one faker.

**Nobody real.** Emails are at `example.com`, kept for examples, which no message reaches; mobiles
start with 052, which libphonenumber's data (2026) gives to no operator; IBANs name a bank that does
not exist. National IDs, registration and VAT numbers only look right: never send them to a service
that checks them.

`SeededRandom` is the dice under it (`next`, `int`, `digits`, `boolean`, `pick`, `sample`), for data
of your own. Anyone can guess what it gives next: never a password, a code or a token.

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
