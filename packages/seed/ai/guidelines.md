Arabic seed data: places as they are, and made-up records that read as real ones.

- Never write a list of countries, nationalities, regions, governorates or cities: `COUNTRIES`,
  `SAUDI_REGIONS`, `SAUDI_GOVERNORATES`, `SAUDI_CITIES`, each row pointing at its parent by `code`
  (kept in the table: rows are found again by it). A project with the `places` feature has them in
  its database already: point at them (`cityId:ref:cities`, `nationalityId:ref:countries`).
- Made-up data is Arabic: `new ArabicFaker('<table>')`, never `@faker-js/faker` or names typed by
  hand. `person()`, `company()`, `address(city?)`, `product()` give fields that belong together: make
  one a row and read them from it. A row's city, region and address are of one place:
  `faker.address(city)`, `faker.city(rows)` from the table's own rows (`places.city(faker)` in
  `prisma/demo`). Also `mobile`, `email`, `nationalId`, `iban`, `crNumber`, `vatNumber`, `jobTitle`,
  `department`, `brand`, `title`, `note`, `sentence`, `paragraph`, `money(fromRiyals, toRiyals)`
  (halalas), `date(today, from, to)`, `instant(now, from, to)`, `appointment(now, from, to)`
  (`startsAt`, `endsAt` and its `minutes`, by day), `maybe`, `times`, `distinct`.
- One faker for what must not repeat (emails and mobiles of the accounts): it never gives one twice.
- The same seed gives the same data; pass `now` and `today` in. No test expects a name it gives.
- What every installation needs goes in `prisma/seed.ts` (`pnpm db:seed`, idempotent, production too);
  what is made up goes in `prisma/demo` (`pnpm db:demo`, development only), only where it is not
  there yet.
