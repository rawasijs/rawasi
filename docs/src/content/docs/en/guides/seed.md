---
title: Arabic seed data
description: Countries, regions, governorates and cities in your database, and made-up records with Arabic names for every module you write.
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

| Table          | What is in it                                                             | Rows |
| -------------- | ------------------------------------------------------------------------- | ---- |
| `countries`    | the world's countries (ISO 3166-1): name, nationality, calling code       | 249  |
| `regions`      | Saudi Arabia's regions                                                    | 13   |
| `governorates` | the governorates (141), and the cities the regions are governed from (13) | 154  |
| `cities`       | cities and towns: their region, their governorate, their place on the map | 331  |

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

- **Accounts:** 21 people on the app's staff, in three roles.
- **Organizations:** 14 members in your own with their teams and three invitations, and eight
  customers with members and teams of theirs, one of them suspended.
- **The site:** ten posts, published, scheduled and drafts, and 12 messages from visitors.
- **Your modules:** 25 records of each module `make:module` wrote, in every organization that has
  none of them; eight where no two share a name (branches, departments, categories).

It prints one person of each kind to sign in as. Everyone's password is `ADMIN_PASSWORD` in
`apps/api/.env`:

```text
dalal.alahmadi@example.com     مشرف التشغيل
budoor.alhuthali@example.com   الدعم الفني
ghazi.almalki@example.com      محرر المحتوى
omar.alhuthali@example.com     العضو، منشأتي
joud.alfaifi@example.com       المالك، شركة غيمة الخزامى للخدمات الزراعية
```

- **Never twice:** run it again after each module or feature you add: it adds theirs, and nothing
  that is there already.
- **The same every time:** the same names and numbers on your computer and a colleague's, with dates
  counted from the day it runs.
- **Not for production:** it refuses to run with `NODE_ENV=production`.
- **Nobody's:** emails are at `example.com`, which no message reaches, IBANs name a bank that does
  not exist, and national IDs and registration numbers only look right.

### Your module's records

`make:module` writes each module's file in `prisma/demo/modules`, and chooses each field's value by
its name and type. This is what it wrote for the branches above:

```ts
data: faker
  .distinct(8, () => places.city(faker))
  .map((city, i) => {
    const address = faker.address(city);
    return {
      organizationId,
      name: `فرع ${city.name}`,
      cityId: city.id,
      street: address.street,
      openedOn: new Date(`${faker.date(today, -120, -16)}T00:00:00.000Z`),
      createdAt: faker.instant(now, i - 8, i - 7),
    };
  }),
```

| Fields                                         | What they are given                                        |
| ---------------------------------------------- | ---------------------------------------------------------- |
| `name`, `phone`, `email` in `customers`        | one person: the email is of the name                       |
| `name`, `crNumber`, `vatNumber` in `suppliers` | one company                                                |
| `cityId`, `regionId`, `district`, `address`    | one place: the city in its region, the address in the city |
| `startsAt`, `endsAt`                           | an appointment around today, that ends after it starts     |
| `price`, `salary`, `rent`                      | an amount such a thing costs                               |
| `birthDate`, `paidAt`, `dueDate`               | long ago, lately, and around today                         |
| `title`, `notes`, `description`                | a short text in Arabic                                     |

A field whose name says nothing is given a plain value of its type. **The file is yours:** change it
to show what your customers will see.

## In your own code

The package works in any project, with any database:

```ts
import { ArabicFaker, SAUDI_CITIES } from '@rawasi/seed';

const faker = new ArabicFaker('customers');

faker.person(); // { name: 'رزان عبدالملك الجابري', email: 'razan.aljabri@example.com', mobile: '+966525769645', … }
faker.company(); // { name: 'مؤسسة نخيل الصحراء لقطع الغيار', crNumber: '9382824161', … }
faker.address(); // { street: 'شارع ابن خلدون', district: 'حي الملك فهد', city: 'ثار', postalCode: '64243', … }

SAUDI_CITIES.filter((city) => city.region === 'SA-02'); // the cities of the Makkah region
```

The rest (job titles, departments and products, national IDs and IBANs, amounts and dates) is on
[the package's page](https://github.com/rawasijs/rawasi/tree/main/packages/seed).

## In a project made before this

`pnpm rawasi add` runs the version your project was made with, which does not know a newer feature.
Add the countries and cities with the latest one, your changes committed first:

```bash
npx create-rawasi@latest add places
pnpm db:setup
```

Upgrade the packages, so `make:module` knows the cities and the made-up records:

```bash
pnpm up -r --latest "@rawasi/*"
```

The made-up data is copied from a new project with the same features as yours: its
`apps/api/prisma/demo` folder, and the `db:demo` script in both `package.json` files (the root's and
`apps/api`'s).
