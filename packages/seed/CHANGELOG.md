# @rawasi/seed

## 0.38.0

### Patch Changes

- @rawasi/shared@0.38.0

## 0.37.0

### Patch Changes

- @rawasi/shared@0.37.0

## 0.36.0

### Patch Changes

- @rawasi/shared@0.36.0

## 0.35.0

### Patch Changes

- Updated dependencies [dbb53c5]
- Updated dependencies [ea0e800]
  - @rawasi/shared@0.35.0

## 0.34.0

### Minor Changes

- 7e6f2ce: A project starts with data in Arabic: the world's countries and Saudi Arabia's regions, governorates and cities in its database, made-up people, companies and records to work with, and a factory of them for every seed and every test.
  
  - `@rawasi/seed`, a new package, pure TypeScript:
    - `COUNTRIES` (249, with their nationalities and calling codes), `SAUDI_REGIONS` (13), `SAUDI_GOVERNORATES` (141, and the 13 cities the regions are governed from) and `SAUDI_CITIES` (331, with where each is), in Arabic and in English. Each row points at its parent by a `code` that never changes.
    - `ArabicFaker`: people (username, email, mobile), jobs, qualifications and nationalities; companies, brands, banks and national addresses in real cities; products, services, dishes, courses, properties, vehicles and their plates, each with a price it could have; appointments, files, pictures, notes, titles, messages, questions, reviews and other texts; codes, amounts and dates; and national IDs, IBANs, registration and VAT numbers and barcodes with their check digits. The same data for the same seed, no email or mobile twice, and nobody real. Each name has its English beside it (`product.nameEn`), and `englishOf(faker.department())` gives the English of a word or a text.
    - `defineFactory('customers', (faker, n) => ({ … }))`: what a record looks like, written once for a seed and for tests. `make({ isActive: false })`, `many(25, { organizationId })`, `distinct(8, 'name')`, `with({ … })` and `seeded('…')`.
  - The starter has a new feature, `places`: four tables that `pnpm db:seed` fills, and pickers for anyone signed in that search in Arabic and in English (`GET /cities/lookup?regionId=&search=`, `/countries`, `/regions`, `/governorates`; `api.places` in the apps).
  - `pnpm db:demo` fills a development database with made-up data in Arabic for the features the project has: the app's staff, organizations with their members, teams and invitations, posts and messages, and each module's records. Running it again adds nothing twice, and it refuses `NODE_ENV=production`.
  - The first administrator and the first staff role the seed makes are named «مدير النظام».
  - `rawasi make:module` writes the module's factory too (`prisma/demo/modules/<module>.ts`), for `pnpm db:demo` and for the module's tests, and takes the seed's places as refs: `cityId:ref:cities`. Each value is chosen by its field's name and type, and a record's values agree with each other: `nameEn` is the English of `nameAr`, the email is of the name, the address in its city, the total the price times the quantity with its VAT, the net salary what was earned less what was taken off, and nothing delivered before it was paid for. `rawasi remove:module` takes it back out.
  - `rawasi make:factory <table>` writes the same for a table a project has already, read from its `prisma/schema.prisma`. The menu (`pnpm rawasi`) offers it too.
  - `create-rawasi add` asks for a package the feature needs and the project, made before it, does not have.
  
  A project made before this takes the countries and cities with the latest version, `npx create-rawasi@latest add places`, then `pnpm db:setup`. The made-up data is copied from a new project with the same features: `apps/api/prisma/demo`, and the `db:demo` script in both `package.json` files. The staff role a project has already keeps its name.

### Patch Changes

- Updated dependencies [73f426c]
  - @rawasi/shared@0.34.0
