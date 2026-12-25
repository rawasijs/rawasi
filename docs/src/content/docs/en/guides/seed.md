---
title: Arabic seed data
description: Countries, regions, governorates and cities in your database, and made-up records with Arabic names for every module you write and for its tests.
---

A new project comes with two kinds of data, both from
[`@rawasi/seed`](https://github.com/rawasijs/rawasi/tree/main/packages/seed):

- **Real data every address needs:** the world's countries with their nationalities and calling
  codes, and Saudi Arabia's regions, governorates and cities, in Arabic and in English.
- **Made-up data for development:** people, companies, addresses, appointments and texts that read
  as real ones and belong to nobody, so your screens are full before your first customer.

```bash
pnpm db:setup    # the tables, the countries and cities, the first administrator
pnpm db:demo     # the made-up data: whenever you like, in development only
```

## Countries and cities

The `places` feature (on by default, or added later with `pnpm rawasi add places`) gives you four
tables that `pnpm db:seed` fills:

| Table          | What is in it                                                                            | Rows |
| -------------- | ---------------------------------------------------------------------------------------- | ---- |
| `countries`    | the world's countries (ISO 3166-1): name and nationality in both languages, calling code | 249  |
| `regions`      | Saudi Arabia's regions                                                                   | 13   |
| `governorates` | the governorates (141), and the cities the regions are governed from (13)                | 154  |
| `cities`       | cities and towns: their region, their governorate, their place on the map                | 331  |

Every row has a `code` that never changes, so `pnpm db:seed` is safe to run again: it adds what is
missing, corrects what a newer version of the package corrected, and never touches a row you added
with a code of your own.

### Point a module at a city

```bash
cd apps/api
pnpm rawasi make:module branches --fields "name:string cityId:ref:cities street:string openedOn:date" --label-ar "الفروع"
```

`ref:regions`, `ref:governorates` and `ref:countries` work the same way (a nationality:
`nationalityId:ref:countries`). The form `make:page` writes has a picker that searches in Arabic and
in English: «جده» finds «جدة», and so does `jeddah`.

The routes are open to anyone signed in, with no permission:

```text
GET /api/v1/cities/lookup?regionId=…&governorateId=…&search=…
GET /api/v1/governorates/lookup?regionId=…
GET /api/v1/regions/lookup
GET /api/v1/countries/lookup?search=…
```

A country is found by its name or by its nationality: «كويتي» finds «الكويت».

In the web and phone apps: `api.places.cities({ regionId, search })`.

### Keep fewer, or add your own

The four lists are at the top of `apps/api/prisma/places.ts`. Only the Gulf countries? Filter them
before the first `pnpm db:setup`:

```ts
const GULF = ['SA', 'AE', 'KW', 'BH', 'QA', 'OM'];

export const PLACES = {
  countries: COUNTRIES.filter((country) => GULF.includes(country.code)),
  regions: SAUDI_REGIONS,
  governorates: SAUDI_GOVERNORATES,
  cities: SAUDI_CITIES,
};
```

A town is missing? Add it to `cities`, with a code of your own.

:::note[Where the list comes from]
The governorates and their towns follow [Saudipedia](https://saudipedia.com)'s lists as they were in
December 2026; other lists count them differently. Something wrong or missing?
[Tell us](https://github.com/rawasijs/rawasi/issues).
:::

## Made-up data

`pnpm db:demo` adds to the development database what your project's features need:

- **Accounts:** 26 people on the app's staff, in four roles.
- **Organizations:** 14 members in your own with their teams and three invitations, and eight
  customers with members and teams of theirs, one of them suspended.
- **The site:** ten posts, published, scheduled and drafts, and 12 messages from visitors.
- **Follow-ups:** each message that was read is someone's, with its day and their notes: some late,
  some for today, some done.
- **Your modules:** 25 records of each module `make:module` wrote, in every organization that has
  none of them; eight where no two share a name (branches, departments, categories).

It prints one person of each kind to sign in as. Everyone's password is `ADMIN_PASSWORD` in
`apps/api/.env`:

```text
dalal.alomar@example.com            مشرف التشغيل
fahad.alqarni@example.com           الدعم الفني
abdulrahman.alibrahim@example.com   محرر المحتوى
hussain.alajmi@example.com          خدمة العملاء
omar.alshehri@example.com           العضو، منشأتي
raghad.alajmi@example.com           المالك، مؤسسة ركن الربيع للخدمات الطبية
```

- **Never twice:** run it again after each module or feature you add: it adds theirs, and nothing
  that is there already.
- **The same every time:** the same names and numbers on your computer and a colleague's, with dates
  counted from the day it runs.
- **Not for production:** it refuses to run with `NODE_ENV=production`.
- **Nobody's:** emails are at `example.com`, which no message reaches, mobiles start with 052, which
  no operator has, IBANs name a bank that does not exist, and national IDs and registration numbers
  only look right.

### Your module's records

`make:module` writes each module's file in `prisma/demo/modules`, and in it the module's factory: what
one of its records looks like, each value chosen by its field's name and type. This is what it wrote
for the branches above:

```ts
export const branchFactory = ({ today, places }: Pick<Demo, 'today' | 'places'>) =>
  defineFactory('branches', (faker) => {
    const city = places.city(faker);
    return {
      name: `فرع ${city.name}`,
      cityId: city.id,
      street: faker.address(city).street,
      openedOn: new Date(`${faker.date(today, -120, -16)}T00:00:00.000Z`),
    };
  });
```

Below it is what adds some to every organization. The values of a record agree with each other:

| Fields                                                       | What they are given                                                                   |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| `name`, `phone`, `email` in `customers`                      | one person: the email is of the name                                                  |
| `name`, `crNumber`, `vatNumber` in `suppliers`               | one company                                                                           |
| `nameAr`, `nameEn`, `descriptionAr`, `descriptionEn`         | the same name and the same text, in Arabic and in English                             |
| `cityId`, `regionId`, `district`, `address`                  | one place: the city in its region, the address in the city                            |
| `quantity`, `unitPrice`, `discount`, `vat`, `total`          | a sum that adds up: the price times the quantity less the discount, the VAT inside it |
| `basicSalary`, `housingAllowance`, `deductions`, `netSalary` | the net is what was earned less what was taken off                                    |
| `capacity`, `bookedSeats`, `availableSeats`                  | never more booked than there are, and what is left is the rest                        |
| `startsAt`, `endsAt`                                         | an appointment around today, that ends after it starts                                |
| `paidAt`, `shippedAt`, `deliveredAt`                         | one after the other: nothing is shipped before it is paid for                         |
| `price`, `salary`, `rent`                                    | an amount such a thing costs                                                          |
| `birthDate`, `dueDate`                                       | long ago, and around today                                                            |
| `title`, `notes`, `description`                              | a short text in Arabic                                                                |

A field whose name says nothing is given a plain value of its type. **The file is yours:** change it
to show what your customers will see.

### In your tests

The same factory gives your tests their records, so a test says only what it is about:

```ts
import { customerFactory } from '../../prisma/demo/modules/customers';

const customers = customerFactory();

await prisma.customer.createMany({ data: customers.many(30, { organizationId }) });
await prisma.customer.create({ data: customers.make({ organizationId, isActive: false }) });
```

### For a table you have already

A table you wrote yourself, not `make:module`? This reads it from `prisma/schema.prisma`, writes its
factory and adds its records to `pnpm db:demo`:

```bash
cd apps/api
pnpm rawasi make:factory lease_items
```

A column that may be empty, and whose name says nothing, stays empty: the command lists it, for you to
say what it holds.

## In your own code

The package works in any project, with any database:

```ts
import { ArabicFaker, SAUDI_CITIES } from '@rawasi/seed';

const faker = new ArabicFaker('customers');

faker.person(); // { name: 'رزان عبدالملك الصاعدي', email: 'razan.alsaedi@example.com', mobile: '+966527696459', … }
faker.company(); // { name: 'مؤسسة نخيل الجنوب للأغذية', crNumber: '9828241610', … }
faker.address(); // { street: 'شارع عائشة أم المؤمنين', district: 'حي النزهة', city: 'الطائف', postalCode: '27101', … }

SAUDI_CITIES.filter((city) => city.region === 'SA-02'); // the cities of the Makkah region
```

Each name has its English beside it (`person.nameEn`, `product.nameEn`, `city.nameEn`), and
`englishOf` gives it for a word or a text: `englishOf(faker.department())`.

A factory is written once, for your made-up data and your tests, with Prisma, TypeORM or no database
at all:

```ts
import { defineFactory } from '@rawasi/seed';

export const customers = defineFactory('customers', (faker) => {
  const person = faker.person();
  return { name: person.name, email: person.email, phone: person.mobile, isActive: true };
});

customers.many(25, { organizationId }); // 25 customers of one organization
customers.make({ isActive: false }); // one that was stopped
customers.distinct(8, 'name'); // eight, no two with the same name
```

The rest is on [the package's page](https://github.com/rawasijs/rawasi/tree/main/packages/seed): jobs
and qualifications, products, services, dishes and courses, homes, cars and their plates, national IDs,
registration numbers, IBANs and barcodes, questions, reviews and messages, pictures and files, amounts
and dates.

## In a project made before this

`pnpm rawasi add` runs the version your project was made with, which does not know a newer feature.
Add the countries and cities with the latest one, your changes committed first:

```bash
npx create-rawasi@latest add places
pnpm db:setup
```

Upgrade the packages, so `make:module` knows the cities, the made-up records and their factories:

```bash
pnpm up -r --latest "@rawasi/*"
```

The made-up data is copied from a new project with the same features as yours: its
`apps/api/prisma/demo` folder, and the `db:demo` script in both `package.json` files (the root's and
`apps/api`'s).
