Arabic seed data: places as they are, made-up records that read as real ones, and factories.

- Never write a list of countries, nationalities, regions, governorates or cities: `COUNTRIES`,
  `SAUDI_REGIONS`, `SAUDI_GOVERNORATES`, `SAUDI_CITIES`, each row pointing at its parent by `code`
  (kept in the table: rows are found again by it). A project with the `places` feature has them in
  its database already: point at them (`cityId:ref:cities`, `nationalityId:ref:countries`).
- Made-up data is Arabic: `ArabicFaker`, never `@faker-js/faker`, names typed by hand or a list of
  words of your own before looking for it here: people (`person`, `personName`, `birthDate`,
  `nationality`, `relation`, `job`, `qualification`, `major`, `specialty`), how to reach them
  (`mobile`, `landline`, `email`, `username`, `website`), companies (`company`, `brand`, `bank`,
  `iban`, `crNumber`, `vatNumber`, `nationalId`), what is sold (`product`, `service`, `dish`,
  `course`, `property`, `vehicle`, `plate`, `color`, `unit`, `barcode`), files (`file`, `image`),
  texts (`title`, `event`, `headline`, `note`, `sentence`, `paragraph`, `description`, `message`,
  `question`, `review`, `tag`), codes (`code`, `letters`, `digits`, `uuid`, `ip`, `mac`,
  `userAgent`), `money(fromRiyals, toRiyals)` (halalas), dates (`date(today, from, to)`,
  `instant(now, from, to)`, `timeline(now, count, from, to)`, `time`, `appointment(now, from, to)`
  with `startsAt`, `endsAt` and its `minutes`), lists (`times`, `distinct`, `unique`, `maybe`,
  `pick`, `weighted`, `sample`, `shuffle`).
- Fields that belong together come from one thing: one `person()`, `company()` or `product()` a row,
  read for each of its columns. A row's city, region and address are of one place:
  `faker.address(city)`, `faker.city(rows)` from the table's own rows (`places.city(faker)` in
  `prisma/demo`). A total is worked out from its parts, never made on its own.
- For an app in two languages, the English is of the very same thing: `product.name` and
  `product.nameEn`, `city.nameEn`, `person.nameEn`, `country.nationalityEn`; for a word or a text the
  faker gave (`department()`, `title()`, `description()`), `englishOf(text)`. Notes, messages and
  reviews are in Arabic alone.
- What a record looks like is written once, in a factory: `defineFactory('customers', (faker, n) =>
({ … }))`. The seed takes `customers.many(25, { organizationId })`; a test takes
  `customers.make({ isActive: false })`, saying only what it is about, never a whole record by hand.
  Also `distinct(8, 'name')`, `with({ … })`, `seeded('…')`; `over` may be a function, `(faker, i,
made) => ({ … })`. A module's is in `prisma/demo/modules/<module>.ts`, written by `make:module`; for
  a table there already, `pnpm rawasi make:factory <table>`.
- One faker (or one factory) for what must not repeat (emails and mobiles of the accounts): it never
  gives one twice.
- The same seed gives the same data; pass `now` and `today` in. No test expects a name it gives.
- What every installation needs goes in `prisma/seed.ts` (`pnpm db:seed`, idempotent, production too);
  what is made up goes in `prisma/demo` (`pnpm db:demo`, development only), only where it is not
  there yet.
