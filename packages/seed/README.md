# @rawasi/seed

Everything a seed or a factory needs, in Arabic: what an address is made of (the countries, and Saudi
Arabia's regions, governorates and cities), and made-up people, companies, products, appointments,
numbers and texts that read as real Arabic ones do, for development and tests.

Pure: no database, no HTTP, no clock. A project made by `create-rawasi` seeds its places from it
(`pnpm db:seed`) and fills itself with made-up records (`pnpm db:demo`).

```bash
pnpm add @rawasi/seed
```

## Places

```ts
import { COUNTRIES, SAUDI_REGIONS, SAUDI_GOVERNORATES, SAUDI_CITIES } from '@rawasi/seed';

COUNTRIES[0]; // every country and territory of ISO 3166-1
// { code: 'AD', iso3: 'AND', name: 'أندورا', nameEn: 'Andorra', nationality: 'أندوري', nationalityEn: 'Andorran', dialCode: '+376' }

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
  «كورية جنوبية». `nationalityEn` is for both: `Saudi`. They are null for a territory whose people
  hold another country's.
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
// { gender: 'female', name: 'رزان عبدالملك الصاعدي', fullName: 'رزان عبدالملك عادل الصاعدي',
//   firstName: 'رزان', fatherName: 'عبدالملك', grandfatherName: 'عادل', familyName: 'الصاعدي',
//   nameEn: 'Razan Alsaedi', fullNameEn: 'Razan Abdulmalik Adel Alsaedi', firstNameEn: 'Razan',
//   fatherNameEn: 'Abdulmalik', grandfatherNameEn: 'Adel', familyNameEn: 'Alsaedi',
//   username: 'razan.alsaedi', email: 'razan.alsaedi@example.com', mobile: '+966527696459' }
faker.company();
// { name: 'مؤسسة نخيل الجنوب للأغذية', nameEn: 'Nakheel Aljanoub Foods Establishment',
//   brand: 'نخيل الجنوب', brandEn: 'Nakheel Aljanoub', activity: 'الأغذية', activityEn: 'Foods',
//   crNumber: '9828241610', vatNumber: '393711332800003', phone: '+966107777424',
//   email: 'info@nakheel-aljanoub.example.com', website: 'https://nakheel-aljanoub.example.com' }
faker.address(); // a national address in a real city; faker.address(city) in that one
// { buildingNumber: '7435', street: 'شارع عائشة أم المؤمنين', district: 'حي النزهة', city: 'الطائف',
//   postalCode: '27101', additionalNumber: '6303', shortAddress: 'XTHW7435', governorate: 'الطائف',
//   region: 'منطقة مكة المكرمة', streetEn: 'Aishah Umm Al Muminin Street',
//   districtEn: 'An Nuzhah District', cityEn: 'Taif', governorateEn: 'Taif',
//   regionEn: 'Makkah Region', lat: 21.257, lng: 40.3985 }
faker.product();
// { name: 'آلة قهوة', nameEn: 'Coffee Machine', category: 'أجهزة كهربائية',
//   categoryEn: 'Appliances', price: 246500 } (halalas)
```

| What             | How                                                                                                                                                                                                              |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| People           | `person(gender?)`, `personName(gender?)`, `birthDate(today, fromAge?, toAge?)`, `nationality(gender?)`, `relation(gender?, 'adult' \| 'child')` («أخت»)                                                          |
| Reaching them    | `mobile()` (`+96652…`), `landline()` (`+96610…`), `email(nameEn?)`, `username(nameEn?)`, `website(nameEn?)`                                                                                                      |
| Work and study   | `job(gender?)` (the title and its department), `jobTitle(gender?)`, `department()`, `qualification()`, `major()`, `specialty()` (a doctor's)                                                                     |
| Numbers          | `nationalId('citizen' \| 'resident')`, `crNumber()`, `vatNumber()`, `iban()`, `barcode()`: the length and the check digits of the real ones                                                                      |
| Companies, money | `company()`, `brand()` («واحة الندى»), `bank()` (its name and SWIFT code), `money(fromRiyals, toRiyals)` in halalas                                                                                              |
| Places           | `city(among?)`, `address(city?)`, `country(among?)`: large cities, and Saudi Arabia, more than the rest                                                                                                          |
| What is sold     | `product()`, `service()` (and its minutes), `dish()`, `course()` (and its hours), `property(address?)`, each with its price; `vehicle(today)`, `plate()`, `color()`, `unit()`                                    |
| Files            | `file()` (its name, type and size), `image(name?)` (an SVG in the link itself, for an `<img>` on the web)                                                                                                        |
| Texts            | `title()` («متابعة عرض السعر»), `event()`, `headline()`, `note()`, `sentence()`, `paragraph(sentences?)`, `description(sentences?)`, `message()`, `question()` (and its answer), `review()` (1 to 5), `tag()`    |
| Codes            | `code(length?)` (`7B6RKB`), `letters(count)`, `digits(count)`, `uuid()`, `ip()`, `mac()`, `userAgent()`                                                                                                          |
| Dates            | `date(today, from, to)` (`YYYY-MM-DD`), `instant(now, from, to)`, `appointment(now, from, to)`, `timeline(now, count, from, to)` (one after the other), in days from the one given; `time(from?, to?)` (`17:00`) |
| Lists            | `times(20, (i) => …)`, `distinct(3, () => faker.department())`, `unique('shelf', () => faker.letters(2))`: never the same one twice                                                                              |
| Empty fields     | `maybe(() => faker.note())`: null three times in ten, or `1 - chance`                                                                                                                                            |
| Chance           | `pick(list)`, `weighted([['paid', 8], ['cancelled', 1]])`, `sample(list, 3)`, `shuffle(list)`, `int(from, to)`, `decimal(from, to, digits?)`, `boolean(chance?)`                                                 |

What belongs together comes together: make one person, one company or one product a row, and read its
fields from it.

For an app in two languages, each name has its English beside it (`person.nameEn`, `product.nameEn`,
`address.districtEn`), and `englishOf` gives the English of a word or a text from the faker, a job,
a department, a headline, a description:

```ts
import { englishOf } from '@rawasi/seed';

const name = faker.department();
const department = { nameAr: name, nameEn: englishOf(name) }; // { nameAr: 'المالية', nameEn: 'Finance' }
```

What a person writes (`note()`, `message()`, `review()`) is in Arabic alone.

`city` and `country` also pick from a list of yours: one region's cities, or your table's rows, so
the id and the address are of the same city:

```ts
const rows = await prisma.city.findMany({ select: { id: true, code: true } });
const ids = new Map(rows.map((row) => [row.code, row.id]));
const cities = SAUDI_CITIES.map((city) => ({ ...city, id: ids.get(city.code)! }));

const city = faker.city(cities);
const branch = { name: `فرع ${city.name}`, cityId: city.id, street: faker.address(city).street };
```

## A factory for your records

What a record of yours looks like, written once, for the seed and for the tests:

```ts
import { defineFactory } from '@rawasi/seed';

export const customers = defineFactory('customers', (faker, n) => {
  const person = faker.person();
  return {
    number: `C-${String(n).padStart(4, '0')}`, // n: which one it is, from 1
    name: person.name,
    email: person.email,
    phone: person.mobile,
    city: faker.city().name,
    isActive: true,
    notes: faker.maybe(() => faker.note()),
  };
});
```

A seed asks for many, a test for one, and says only what matters to it:

```ts
await prisma.customer.createMany({ data: customers.many(25, { organizationId }) });

const stopped = await prisma.customer.create({
  data: customers.make({ organizationId, isActive: false }),
});
```

| Call                         | What it gives                                                                                 |
| ---------------------------- | --------------------------------------------------------------------------------------------- |
| `make(over?)`                | One record                                                                                    |
| `many(25, over?)`            | As many as you like; a few can be named: `const [noura, saad] = customers.many(2)`            |
| `distinct(8, 'city', over?)` | Many, no two with the same city                                                               |
| `with(over)`                 | The same factory with something laid over all it makes: `customers.with({ isActive: false })` |
| `seeded('test')`             | The same factory from the start, with other data                                              |

`over` is what you say of the record, in fields the recipe has or others beside them: an object for
all of them, or a function for each one, with its place in the call and what the recipe made of it:

```ts
customers.many(25, (faker, i, made) => ({
  organizationId,
  notes: made.isActive ? null : faker.note(),
  createdAt: faker.instant(now, i - 25, i - 24), // one a day, up to today
}));
```

A factory saves nothing, so it goes with any database or none. In a project made by `create-rawasi`,
`rawasi make:module` writes one for each module, its values chosen by the fields' names, and
`rawasi make:factory <table>` one for a table you have already.

## What to count on

**The same every time.** The seed is a word or a whole number, and the same seed gives the same data
on every run and every computer, so screens, tests and screenshots do not change. A table filled from
a faker or a factory of its own keeps its rows whatever is filled before it. A newer version of the
package may give others: never write a test that expects a name.

**One of its own.** Emails, usernames, mobiles, landlines, IDs, IBANs, plates, barcodes, registration
numbers and company names never repeat in one faker, so a unique column takes them: fill one table
(or all the accounts) from one faker.

**Nobody real.** Emails and websites are at `example.com`, kept for examples, which no message
reaches; mobiles start with 052 and landlines with 010, which libphonenumber's data (2026) gives to
no operator; IBANs name a bank that does not exist; barcodes start with 2, kept for a shop's own use;
short addresses start with X; IP and MAC addresses are those kept for documents. National IDs,
registration and VAT numbers only look right: never send them to a service that checks them. A plate
may be a real car's, so never look one up. Banks are the real ones, by name.

`SeededRandom` is the dice under it, for data of your own. Anyone can guess what it gives next: never
a password, a code or a token.

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
