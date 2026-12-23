---
'@rawasi/seed': minor
'@rawasi/make': minor
'create-rawasi': minor
---

A project starts with data in Arabic: the world's countries and Saudi Arabia's regions, governorates and cities in its database, and made-up people, companies and records to work with.

- `@rawasi/seed`, a new package, pure TypeScript:
  - `COUNTRIES` (249, with their nationalities and calling codes), `SAUDI_REGIONS` (13), `SAUDI_GOVERNORATES` (141, and the 13 cities the regions are governed from) and `SAUDI_CITIES` (331, with where each is), in Arabic and in English. Each row points at its parent by a `code` that never changes.
  - `ArabicFaker`: people, companies, national addresses in real cities, products, appointments, job titles, notes and texts, amounts, dates, and national IDs, IBANs, registration and VAT numbers with their check digits. The same data for the same seed, no email or mobile twice, and nobody real.
- The starter has a new feature, `places`: four tables that `pnpm db:seed` fills, and pickers for anyone signed in that search in Arabic and in English (`GET /cities/lookup?regionId=&search=`, `/countries`, `/regions`, `/governorates`; `api.places` in the apps).
- `pnpm db:demo` fills a development database with made-up data in Arabic for the features the project has: the app's staff, organizations with their members, teams and invitations, posts and messages, and each module's records. Running it again adds nothing twice, and it refuses `NODE_ENV=production`.
- The first administrator and the first staff role the seed makes are named «مدير النظام».
- `rawasi make:module` writes the module's made-up rows too (`prisma/demo/modules/<module>.ts`), each value chosen by its field's name and type, and takes the seed's places as refs: `cityId:ref:cities`. `rawasi remove:module` takes them back out.
- `create-rawasi add` asks for a package the feature needs and the project, made before it, does not have.

A project made before this takes the countries and cities with the latest version, `npx create-rawasi@latest add places`, then `pnpm db:setup`. The made-up data is copied from a new project with the same features: `apps/api/prisma/demo`, and the `db:demo` script in both `package.json` files. The staff role a project has already keeps its name.
