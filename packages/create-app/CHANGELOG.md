# create-rawasi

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
- a08e09d: A new project finds a name in either language, on PostgreSQL, MySQL and MariaDB: «خالد العتيبي» from
  "Khaled Alotaibi", and back.
  
  - **The starter:** the search of accounts, members, a team's members, organizations, the site's messages,
    an invoice's buyer and WhatsApp's customers looks by how the name sounds too (`@rawasi/arabic`: a
    `sound_text` column the database keeps, `nameSearch(search)` in `src/database/name-search.ts`). A
    person's initials know that «عبد الله» is one name. And `GET /organization` and the site's messages no
    longer answer with the column their search is kept in.
  - **`make:module`** writes the same for a field that is a name: a `string` called `name` or ending in
    `Name` (`customerName`, `nameEn`), or one of the new type `name` (`driver:name`), with an e2e test that
    finds it in the other language.
  - **A project made before** changes nothing by itself, and `make:module` writes there what it wrote. To
    take it, three steps: <https://rawasijs.github.io/rawasi/en/guides/arabic/#a-name-in-either-language>.
  - **The web app's tests** have 20 s each, as the phone app's do: on a busy CI runner the longest could pass
    Vitest's 5 s, and failed at random.

### Patch Changes

- Updated dependencies [7e6f2ce]
- Updated dependencies [a08e09d]
  - @rawasi/make@0.34.0

## 0.33.0

### Minor Changes

- fce6afa: `rawasi db use mysql` (or `mariadb`) moves a project to another database: from PostgreSQL to MySQL or MariaDB, or between those two.
  
  - Its `schema.prisma` is converted, its own models with the starter's, and its migrations become one, in that database's SQL, that makes every table. It asks for them to be committed first.
  - Docker, CI, the production stack, the scripts, the texts and `apps/api/.env` follow, the project's own changes kept as `rawasi add` keeps them.
  - What was written by hand for PostgreSQL is listed with its lines: SQL in the code, `mode: 'insensitive'`, and what the project's migrations did besides tables. Fields that use what only PostgreSQL has stop it before anything is written.
  - No data is moved: the old database is left as it is. A project made before the database was a choice stays on PostgreSQL.
  
  It runs `create-rawasi use`, of the version the project was made with. The library: `useCommand` in `@rawasi/make`.
- 3ded8b3: A project runs on PostgreSQL, MySQL or MariaDB, chosen when it is made. A table is described once, in `schema.prisma`, and its migration is written in the project's own database's SQL.
  
  - `create-rawasi`:
    - `--engine postgresql|mysql|mariadb`, asked in a terminal; `--database-url mysql://…` alone says MySQL. The project gets that database's schema, migrations, Docker and CI services, and production stack. MySQL 8.0.21 or later, MariaDB 10.6 or later.
    - The library: `engine` on `createApp`, `isDatabaseUrl` and `defaultDatabaseUrl`; `ENGINES`, `parseEngine`, `engineOf`, `settleEngine`; `Ports.mysql`. A project's `package.json` keeps its database in `rawasi.engine`.
  - `@rawasi/make`:
    - `make:module` and `remove:module` write the model and the migration for the database `schema.prisma` names.
    - `rawasi doctor` checks a MySQL address and port, names an address of another database, and warns about a MariaDB that refuses writes made at the same moment (11.6 and newer, as they come).
    - `rawasi mcp`'s `database_query` reads MySQL and MariaDB too, still read only.
    - The library: `mysqlSchema` and `mysqlMigration` write a PostgreSQL schema and its migration for MySQL and MariaDB.
  - `@rawasi/shared`: `mysqlSearchKey(sql)` writes `searchKey` as a MySQL and MariaDB expression, for a generated `search_text` column.
  - The starter:
    - What databases do each in their own way is in `src/database/engine.ts` (`byName`, `textList`, `ignoringCase`, `upserting`, `uuid`); every other line runs on the three.
    - Lists of texts (a role's permissions, a post's tags, the media it shows) are `Json` columns in place of `String[]`, moved by three migrations.
    - `deploy/.env` names the database's password `DATABASE_PASSWORD`, in place of `POSTGRES_PASSWORD`.
  
  A project made before this stays on PostgreSQL, with nothing to change.

### Patch Changes

- fce6afa: `rawasi add` keeps what the project's `package.json` says of it: the AI tools chosen (`"rawasi".ai`, lost before, so `ai:update` had none to write for), and a script the project wrote its own way, now left as it is and named in what the command reports.
- 4481b00: A new project passes `pnpm audit` again: its `react-native-svg` takes css-select 7, whose `domutils` has the fix for GHSA-42h4-gpjh-8xhf. The pins are for `react-native-svg` and `svgo` alone, so a package of the project's own that wants the older ones (cheerio) keeps them.
  
  A project made before this adds the same line to `pnpm.overrides` in its `package.json`: `"react-native-svg>css-select": "^7.0.0"`.
- b8de5ef: The starter issues tax invoices at the same moment. Issuing holds the seller's lock in a transaction, and read the seller and its ZATCA unit outside it, on a second connection: with about as many people issuing at once as the pool has connections, every one failed after five seconds. Now all it reads goes through the transaction (`units(sellerId, tx)`, `seller(sellerId, tx)`).
  
  A project made before this makes the same change in `apps/api/src/modules/invoicing`: `zatca.ts` (`zatcaUnits` takes `tx`), `invoicing.repository.ts` (`seller` takes `tx`) and the two calls in `stamp()` of `tax-invoices.service.ts`.
- c567f01: A new project passes its own `pnpm verify` again: a newer typescript-eslint than the starter's refused a needless type assertion in one of the phone app's tests.
- 61fbf30: `rawasi make:module`, `make:job` and `remove:module` run from anywhere in a project, not only from `apps/api`.
  
  The command that checks a project is `pnpm rawasi doctor`: `pnpm doctor` is pnpm's own, so the starter's script of that name never ran.
- Updated dependencies [fce6afa]
- Updated dependencies [3ded8b3]
- Updated dependencies [61fbf30]
  - @rawasi/make@0.33.0

## 0.32.1

### Patch Changes

- ccef3de: A new project pins `plist` to 5.0.1 or later (GHSA-rwwr-mcmf-whxp, reached through Expo), so it passes `pnpm audit` again.
- @rawasi/make@0.32.1

## 0.32.0

### Minor Changes

- 3955517: A new admin for every project, pages built by drag and drop, the identity from the admin, and people
  stay signed in.
  
  - The starter's web app has a new frame: a menu that folds by subject (to icons on a wide screen, a drawer on a phone), a search over every page (⌘K), a light and a dark look, and a home page of cards each person arranges: what waits for them, the counts, quick actions, and with the CMS the site's visits by day (`GET /cms/visits`; two counts a day, nothing about the visitor).
  - `pnpm brand '#0f766e'` writes all the apps' colours from the project's one, light and dark, each pair readable.
  - `@rawasi/http`: a refresh that meets no network, a 429 or a 5xx no longer ends the session: the request fails with that error (`HttpError.isTemporary`) and the session is kept. Only a refusal, or `null`, signs the person out.
  - `@rawasi/nest-auth`: `RefreshTokens` takes `overlapSeconds`: for that long a spent token still works, for a browser that never got the answer to its refresh (a page loaded again at once). Default 0, as before; the starter sets 30.
  - The starter's `POST /auth/refresh` has the API's usual rate limit, not sign-in's ten a minute, which a whole office shared.
  - `@rawasi/make`: `make:page` adds its link to `apps/web/src/layout/links.ts`, or to `Sidebar.tsx` in a project made before it.
  - Pages are built from sections, by drag and drop, on the site itself: films that change with the scroll, numbers, cards, steps, plans and more, each with its look and when it shows, and a version for phones (a tall film, shorter words) where it differs. A project's own section is a description in the API and a component in the site.
  - The identity from the admin («الهوية»): colours, logos, fonts, corners, the header (its links' place, spacing and size, a «More» menu for what does not fit, long lists in columns) and the footer (rows split as chosen, items dragged between their parts, opening hours, words and a button among them, contact details written in place), tried on the site before a save and worn by the admin too. Menu links may have icons.
  - Search from the admin («الظهور في البحث»): a score and what each page lacks, Google and WhatsApp previews, `noindex`, schema.org data (with a local business's hours and place), ownership codes and analytics, pictures in the sitemap, large previews in Google, and IndexNow announcing each page published or changed. The media library takes films (MP4, WebM).
  - `@rawasi/cms`: `section` blocks (`sectionCatalog`, `newSection`, `liveBlocks`, the core sections, `phone` versions with `phoneData`/`hasPhone`), `seoChecks`/`seoScore`, `structuredData`/`jsonLd` (with `business`, `LOCAL_TYPES`, `pointOfMapLink`), `max-image-preview:large` in `seoTags`, `images` in `sitemapXml`, `pageTitle` patterns, an optional `icon` on menu items. `validateBlocks` takes a catalogue and, without one, knows the core sections.
  - `@rawasi/storage`: `getRange` on the drivers, for films browsers ask for in parts.

### Patch Changes

- Updated dependencies [3955517]
  - @rawasi/make@0.32.0

## 0.31.0

### Minor Changes

- b407afd: Every generated list goes out as an Excel or CSV file, and comes in from one.
  
  - `@rawasi/spreadsheets`:
    - `readSheet` reads `.xlsx` and CSV row by row, with the line numbers Excel shows, so a file of a million rows is never whole in memory. CSV in UTF-8, UTF-16 or what Excel saves on an Arabic Windows.
    - `sheetChunks` writes either kind row by row from a module's `SheetField`s, and `templateChunks` an empty workbook with lists to pick from and a guide.
    - `matchColumns` finds columns by their Arabic or English name however spelled; `readCell` reads a cell as its field (Arabic digits, riyals, `15/01/2026`, «نعم», a label) or says what is wrong.
    - `exceljs` is no longer needed, for `writeXlsx` either: take it out if nothing else uses it.
  - The starter has a new feature, `spreadsheets` (`pnpm rawasi add spreadsheets` in a project made before it): a person uploads a file, matches its columns, reviews the rows and the problems by line, then saves the good ones, all or none. Rows are checked by the module's create DTO in a background job. Two new permissions, `spreadsheets:import` and `spreadsheets:export`.
  - `@rawasi/make`:
    - `make:module` writes `<module>.sheet.ts`, `GET /<module>/export` and their tests in a project with the feature, and takes `--labels-ar` for the files' headers.
    - `make:page` puts export and import above the list, and shares its labels with the files.
  - `@rawasi/shared`: `isCivilDate` answers false for a month or day that does not exist (`2026-13-45`) instead of throwing.
  - A project with attachments and no organizations passes its own linter and e2e tests.

### Patch Changes

- Updated dependencies [b407afd]
  - @rawasi/make@0.31.0

## 0.30.0

### Minor Changes

- 85167cc: Arabic order, counts and cuts, and Arabic download names.
  
  - `@rawasi/shared`:
    - `compareArabic` (9 before 10, «أحمد» beside «احمد», Arabic before Latin) and `ARABIC_COLLATION_SQL`, the `rawasi_ar` collation for Postgres.
    - `arabicPlural` and `formatCount` («3 أيام», «11 يومًا») without Intl.PluralRules, which Hermes lacks.
    - `truncateText`, which never parts a letter from its tashkeel or splits an emoji.
  - `@rawasi/server`: `contentDisposition`, moved down from `@rawasi/storage` (which re-exports it).
  - `@rawasi/make`:
    - A module's `string` columns sort with `rawasi_ar`.
    - Its migration creates the collation and the search function itself (both safe to repeat), so a project started before them still migrates.
  - The starter:
    - Account, role, organization, team, category and title columns sort with `rawasi_ar`.
    - The invoice downloads use `contentDisposition`.

### Patch Changes

- d6966e3: A project made with `--title` passes its own e2e tests: the API's test setup pins `APP_NAME` (and
  `SIGN_UP`), which Prisma otherwise loaded from `apps/api/.env`. `rawasi ai:install` and `ai:update`
  write `.mcp.json`, `.cursor/mcp.json` and `.vscode/mcp.json` as Prettier lays them out, so a
  project's `pnpm verify` passes after them.
- Updated dependencies [85167cc]
- Updated dependencies [d6966e3]
  - @rawasi/make@0.30.0

## 0.29.0

### Minor Changes

- ad5c23e: Mixed-direction text and Arabic SMS.
  
  - `@rawasi/shared`: `isolate(value, direction)`, `needsIsolation` and `textDirection`. A value with Latin letters or a leading sign in Arabic («INV-2026-000001», «+966…»), or Arabic in English, is wrapped in FSI … PDI. Links, email addresses, numbers and same-direction words are left alone.
  - `@rawasi/notify`:
    - The Notifier isolates the values it puts into a message (FSI … PDI in text, `<bdi>` in HTML), on by default (`isolateValues: false` turns it off). `renderText` takes the text's direction.
    - `smsLength(text)` gives an SMS's encoding and the messages it costs (UCS-2, 70 then 67, for any Arabic).
    - Each SMS delivery records its `segments`, and `smsMaxSegments` refuses a longer one (`sms_too_long`).
  - The starter:
    - Keeps `segments` in the message log and shows it.
    - Takes `SMS_MAX_SEGMENTS`.
- 1e4c12c: Arabic search and input.
  
  - `@rawasi/shared`:
    - `searchKey` and `SEARCH_KEY_SQL` (`rawasi_search_key(text)` for Postgres) are one definition in two places, built from the same character lists (no collation involved). A generated `search_text` column and `contains: searchKey(q)` meet: «احمد» finds «أحمد», «سياره» finds «السيّارة».
    - `cleanText` removes the direction marks and zero-width spaces of pasted text.
    - `latinNumeric` gives Latin digits to a value made of digits.
    - `normalizeArabic` now reads presentation forms (NFKC), the Persian ya and kaf, and invisible marks (removed, not a space). It lower-cases Latin letters only, and treats every character outside its explicit punctuation list as part of a word.
  - `@rawasi/nest-common`: `setupApp({ cleanInput: true })` (`CleanInputPipe`, `cleanInput`) cleans every request's text before validation; passwords and secrets are left as typed.
  - The starter:
    - Searches every list through `search_text`: accounts, organizations, roles, teams, members, invoices, media, categories and messages, and the WhatsApp contact names.
    - Cleans its input.
    - `make:module` gives each module with `string` fields the same search.

### Patch Changes

- Updated dependencies [1e4c12c]
  - @rawasi/make@0.29.0

## 0.28.0

### Minor Changes

- e48c673: The starter's phone app gets the invoices (the list, an invoice's page, issuing a draft, sharing
  an issued one's PDF and emailing it), the
  notifications (the list with the unread count, what each person turns off, and pushes through Expo:
  the phone's token at `POST /notifications/devices`, forgotten on signing out, a tap opening the
  notification's screen) and the assistant (ask, then Yes or No to its proposal). The API keeps each
  person's phones in `push_devices` and pushes every in-app notification to them (`PUSH_DRIVER`,
  `EXPO_ACCESS_TOKEN`). A project made without one of those features loses its phone screens too.
- 9c10c9b: A new starter feature, `whatsapp` (needs organizations): each organization connects its own
  WhatsApp Business number (checked with Meta, its token sealed), reads its customers' conversations
  and replies from the web app, free text within the 24 hours and an approved template after them.
  Meta's signed webhook keeps every message with the organization whose number it reached
  (`WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`). `create-rawasi --features …,whatsapp` and
  `rawasi add whatsapp` know it.

### Patch Changes

- Updated dependencies [9c10c9b]
  - @rawasi/make@0.28.0

## 0.27.0

### Minor Changes

- 57d2269: Tax invoices as PDF, and by email:
  
  - `@rawasi/notify`: `attachments` on `notify` (email only), sent by Resend and SMTP.
  - `@rawasi/invoicing`: `title` prints another document (a credit note) in the invoice's layout.
  - `@rawasi/invoicing` and `@rawasi/pdf` ship their AI guidelines.
  
  The starter:
  
  - `GET /invoicing/invoices/:id/pdf` (Arabic and English, the figures it was issued with). It needs
    Chromium, `PDF_CHROMIUM_PATH`, which the API's image now carries with an Arabic font.
  - The `send-tax-invoice` job emails a document with its PDF. It goes at once to the buyer's email
    on the invoice, or to any address with `POST /:id/send`. A standard invoice goes only once ZATCA
    has cleared it.
  - The web app downloads the PDF and sends the invoice.

### Patch Changes

- 7a37ae8: `@rawasi/ai`: prompt caching on Claude, on by default (`AnthropicModel`'s `cache: false` turns it
  off). Each turn of a tool loop or a conversation reads the tools, the system and what was said from
  Claude's cache, at a tenth of the price. `Usage.inputTokens` stays every input token billed, with
  `cachedInputTokens` and `cacheWriteTokens` beside it; an OpenAI-compatible provider's own cached
  tokens are read too. The starter's assistant counts cached tokens at a tenth against
  AI_MONTHLY_TOKENS.
- Updated dependencies [7a37ae8]
- Updated dependencies [57d2269]
  - @rawasi/make@0.27.0

## 0.26.0

### Minor Changes

- 30ad3f9: `rawasi ai:install` / `ai:update [--check]`: what AI coding tools read in a project, each in its
  own format (Claude Code: a marked block in CLAUDE.md and skills in `.claude/skills` for the
  features the project has; AGENTS.md beside each CLAUDE.md; Cursor's `.cursor/rules`; Copilot's
  instructions), from the project's CLAUDE.md files and the guidelines of the @rawasi packages
  installed, at their versions. What the project wrote itself is never touched. create-rawasi asks
  which tools (`--ai`) and writes them once installed; the starter has `pnpm ai:update`.
  
  Each package now ships `ai/guidelines.md`: how it is meant to be used, for an AI coding tool.

### Patch Changes

- Updated dependencies [30ad3f9]
- Updated dependencies [0bce4cf]
  - @rawasi/make@0.26.0

## 0.25.0

### Minor Changes

- 8c446ec: The AI assistant, a feature of the starter (`assistant`, in the wizard or `pnpm rawasi add
  assistant`): a person asks in their own words on «المساعد»; the model (`AI_PROVIDER`: Claude or
  any OpenAI-compatible API, through @rawasi/ai) reads through the API's own routes as that person
  (@rawasi/mcp's tools, only those their keys open, called over HTTP with their token and
  organization); a change it wants is shown with its exact inputs and runs only on the person's Yes.
  Each person's conversations, in the organization they act in; `AI_MONTHLY_TOKENS` caps an
  organization's month (`assistant:use`, for people only).

### Patch Changes

- Updated dependencies [8c446ec]
  - @rawasi/make@0.25.0

## 0.24.0

### Minor Changes

- 9b10a22: Tax invoices and ZATCA, a feature of the starter (`invoicing`, in the wizard or `pnpm rawasi add
  invoicing`): drafts written freely, then issued with the next number of their year (`INV-2027-000001`,
  gapless, inside the seller's lock), ZATCA's totals and the QR; credit notes on an issued invoice,
  never past its total; standard or simplified by the buyer. The seller's legal details and its unit
  with ZATCA (configured, connected with the OTP, tested on the sandbox then simulation, renewed) are
  on one settings screen; once connected on production, every document is signed as it is issued and
  the `zatca-submit` job clears or reports it. Each organization its own invoices, unit and series
  (`invoicing-invoices:view|create|update|delete|issue`, `invoicing-settings:view|update`).
  `ZATCA_SANDBOX=1` runs its e2e test against ZATCA's developer portal.
- 47d78ef: Notifications, a feature of the starter (`notifications`, in the wizard or `pnpm rawasi add
  notifications`): the Notifier writes in-app notifications (the bell beside the app's name, with the
  unread count; a page that opens each one where it points and marks it read), keeps what each person
  turned off by channel (`NOTIFICATION_CHOICES`: the optional ones; sign-in codes and invitations
  always go out) and logs every attempt on every channel with the address masked
  (`notification-log:view`, for the staff). A subscription invoice due reaches the owners in the app
  too, and ZATCA rejecting an invoice tells the person who issued it. The nightly
  `prune-notifications` job removes read notifications after 90 days and the log after 180.

### Patch Changes

- Updated dependencies [9b10a22]
- Updated dependencies [47d78ef]
  - @rawasi/make@0.24.0

## 0.23.0

### Minor Changes

- 1ad0d5d: The activity log, a feature of the starter (`audit`, chosen in the wizard, or `pnpm rawasi add
  audit`): an `audit_logs` table, `AUDIT` for the services (@rawasi/audit's recorder: changed fields
  only, secrets redacted, inside the change's transaction), `GET /audit` (by record, kind, person and
  action; each organization its own; `audit:view`) and the web app's «سجل النشاطات» page. Roles and
  members record their changes. `make:module` writes the recording into every new module of a
  project that has it (create, update, delete), with its spec.
- a41214d: Attachments, a feature of the starter (`attachments`, in the wizard or `pnpm rawasi add
  attachments`): PDFs and images on any record of the app (a resource of the permission catalog),
  their type read from their bytes, up to `MEDIA_MAX_MB` and 50 a record, kept in `STORAGE_DRIVER`,
  downloaded through the API with the session (`attachments:view|create|delete`; each organization
  its own; recorded in the activity log). The web's `<Attachments>` lists, attaches, downloads and
  deletes, and `make:page` puts it in every generated form once its record is saved. The storage
  moves to `apps/api/src/storage`, shared with the CMS; a file's Arabic name arrives intact.
  create-rawasi keeps what several features share while any of them is chosen, and settles feature
  blocks in migrations.
- 17dc1a1: The starter carries a production stack in `deploy/`: PostgreSQL, Redis, the API (its migrations
  and seed run first, every time), the web app's files, the public site, and Caddy in front with
  HTTPS from Let's Encrypt. `pnpm prod:init` asks the domains and how emails go out and writes
  `deploy/.env` with fresh secrets; `pnpm prod:up` builds and starts it, again to deploy a new
  version; `pnpm prod:logs`. The web app has its own Dockerfile. A project made without the web app
  or the site gets the stack without their services, domains and routes (`rawasi:app` blocks,
  `settleApps`).
- a570fc8: `rawasi doctor` (`pnpm doctor` in the starter) checks what a project needs to run, in the order to
  fix it: Node and pnpm, the packages, `apps/api/.env` and its secrets, the database (answering, its
  migrations applied, started the way the project runs it), the Prisma client and the apps' ports;
  each problem with its fix, exit code 1 while one remains. Exports: `checkProject`,
  `formatChecks`, `readEnvFile`, `atLeast`, `databaseMode`.

### Patch Changes

- Updated dependencies [1ad0d5d]
- Updated dependencies [a41214d]
- Updated dependencies [a570fc8]
- Updated dependencies [a570fc8]
  - @rawasi/make@0.23.0

## 0.22.0

### Minor Changes

- b285ee3: Add a feature to a project after it was made: `pnpm rawasi add <feature>`.
  
  - `pnpm rawasi add accounts` (or `organizations`, `billing`, `cms`; the features they need come with them) runs `create-rawasi add` of the version the project was made with (`pnpm dlx`, or `--from` a built checkout).
  - A project's root `package.json` now says how it was made (`"rawasi"`: the version, apps, features, database, title and ports). `create-rawasi add` makes the starter twice that way, without and with the features, lays both out with the project's Prettier, and merges the difference into the project's files with `git merge-file`, keeping its own changes. Where both only added lines at one place (a generated module and the feature's, above a marker), both stay, the feature's first; lines both changed are left marked for a person.
  - `apps/api/openapi.json` and the package manifests are joined key by key (dependencies in name order), the API's types are made again from the joined document, the feature's migrations are renamed to run after the project's own, and `apps/api/.env` gets the settings it lacks, with fresh secrets and the first administrator's password. Then `pnpm install`; after it, `pnpm db:setup` and `pnpm verify`.
- f4d3a28: Choose the features a project starts with: subscriptions (`billing`) and the site's content (`cms`).
  
  - `create-rawasi` asks which features to keep (both by default), or takes `--features all|none|billing,cms`. A feature left out brings nothing: no API module or tables, no screens in the web and phone apps, no words, settings, dependencies or tests, and its routes are cut from `apps/api/openapi.json` and the generated types. The public site needs `cms`: without it, the apps by default (`--yes` with no `--apps`) leave the site out.
  - In the starter, every line only one feature needs sits between `rawasi:feature <name>` and `rawasi:end <name>` comments; a project keeping the feature gets the lines without the markers.
  - A project's CLAUDE.md lists only the apps it has.
  - After installing, the project's own Prettier lays out the code again for its name: a name longer or shorter than the starter's moved some lines past Prettier's width (or back under it), so `pnpm verify` failed its first check. Without an install, the next steps say `pnpm format`.
- 3e9128c: Organizations are a feature too: a project can start with accounts only.
  
  - `create-rawasi` lists `organizations` beside `billing` and `cms` (`--features accounts,organizations,billing,cms`). Without it the project has accounts, sessions, two-step sign-in and staff roles: what a person may do is their staff role's keys (or everything for an administrator), every account is under `/platform/users`, and there are no organizations, members, invitations, teams, organization roles or `x-organization-id`. `--features accounts` is accounts only.
  - A feature can need another: `billing` needs `organizations` (who pays is an organization). The CLI keeps the needed feature and says so; `--features billing` alone is refused with what to keep.
  - A block can name several features (`rawasi:feature organizations|cms`): it stays while either is kept.
  - Leaving a feature out also cuts the properties and the security scheme it adds to `openapi.json` and the generated types, and the schemas only it used.
  - `make:module` in a project without organizations writes the app's own module: no `organization_id`, and its keys are given through staff roles. `make:page` picks people from `/platform/users` when the project has no `/members`.
- d8cc847: A project can start with its structure only, and `create-rawasi` asks what it starts with.
  
  - Accounts are a feature too: sign-in, sessions, password resets, two-step sign-in, the app's staff and their roles, and the permission every route names. Without them (`--features none`) the project is its structure: the apps, the API with its pipeline (settings, database, health, the document, jobs, emails, errors, the rate limit), the shared packages and their tests; its routes are open, its schema has no table, and there is no secret to make and no administrator to seed. Organizations and the site's content need accounts.
  - The first question about features is what the project starts with: everything (the default), accounts only, the structure only, or feature by feature.
  - `make:module`, `make:page` and `remove:module` refuse a project without accounts, saying so: a module's routes and screens each name a permission.
  - A marker block may sit inside another (an organizations line inside an accounts block): its lines stay only while both features do.
  - The rate limit is AppModule's own guard, first of every route's guards, so it works with or without accounts.
  - Without accounts, `apps/api/openapi.json` keeps only the health routes and `packages/api-types` writes `schemas: never`, as openapi-typescript does.

### Patch Changes

- Updated dependencies [b285ee3]
- Updated dependencies [3e9128c]
- Updated dependencies [d8cc847]
  - @rawasi/make@0.22.0

## 0.21.0

### Minor Changes

- 3b9bcc3: A project runs on its own PostgreSQL by default, with no Docker and nothing to install.
  
  - `create-rawasi --db embedded` (the new default; `docker` and `local` stay): the `embedded-postgres` package brings PostgreSQL 16 with `pnpm install`, `pnpm db:setup` creates it in `.data/postgres`, `pnpm dev` starts it first, `pnpm db:stop` stops it. It listens on 127.0.0.1 only.
  - `rawasi db start | stop | status` (@rawasi/make): runs it in the background from `DATABASE_URL` in `apps/api/.env` (its port, user, password and database), creating it the first time; as root it runs as the `postgres` user.
  - The CLI gives the database a free port when the starter's is taken (the project's own, or Docker's PostgreSQL and Mailpit), checks Node 22.12, offers to install pnpm when it is missing, waits for Docker to start instead of skipping, warns when the apps' ports are taken, and once the database is set up offers to start the project and opens the web app.
  - The starter's API prints emails and SMS codes in its terminal with `EMAIL_DRIVER=console` and `SMS_DRIVER=console` (the default in development now; both refused in production), so invitations and resets work with no mail catcher.
  - The phone app reaches the API on the computer running Expo, at the address it loaded from, when `EXPO_PUBLIC_API_URL` is not set: a phone on the same Wi-Fi works with nothing to configure.

### Patch Changes

- Updated dependencies [3b9bcc3]
  - @rawasi/make@0.21.0

## 0.20.0

### Minor Changes

- c547b68: The starter's web and phone apps work in organizations. The session acts in one (remembered between
  visits) and the shared client sends it with every request (`x-organization-id`); what a person may
  do is their staff role's keys and their role's there. The web app has a switcher in the menu (only
  for someone in more than one), the organization's people (invite, change a role, let go, the
  invitations waiting), its teams and their leads, its own roles (the owner's never edited), its
  details (CR and VAT numbers), leaving it and making another; under «إدارة التطبيق» every
  organization (taken on for an owner by email, suspended), every account and the staff roles; and a
  sign-up page while the API takes sign-ups (`GET /auth/sign-up`). An invitation to someone with an
  account joins them with the link alone. The phone app lists the organization's people (change a
  role, let go, invite) and moves between organizations under «المزيد». `/auth/me` lists a person's
  organizations in the order they joined them, so they act in the first one until they choose.

### Patch Changes

- Updated dependencies [89664a4]
  - @rawasi/make@0.20.0

## 0.19.0

### Minor Changes

- 8ac78a6: A CMS: the site's content managed from the admin, served to a public site that search engines
  and link previews read.
  
  New package `@rawasi/cms`, pure, for the API, the admin and the site alike: content blocks
  (heading, paragraph, list, quote, image, video, button, divider, FAQ) checked by
  `validateBlocks` with each problem's path, written to text (`blocksToText`, `excerptOf`,
  `readingMinutes`, `outlineOf`) and to escaped HTML (`blocksToHtml`); inline `**bold**`,
  `*italic*` and `[links](/x)` (`parseInline`, `inlineToHtml`, `safeHref`: never `javascript:`);
  Arabic-aware slugs (`slugify`, `isSlug`, `nextFreeSlug`); publishing with scheduling
  (`publishState`, `isLive`); YouTube and Vimeo embeds (`videoEmbedUrl`); menus
  (`validateMenu`, `isActiveHref`); SEO tags with hreflang (`seoTags`); `sitemapXml` and `rssXml`.
  
  `@rawasi/server`: `imageSize(bytes)` reads a JPEG's (its EXIF turn included), PNG's, GIF's or
  WebP's width and height from its header.
  
  The starter (`create-rawasi`) gets the CMS in three places:
  
  - The API (`modules/cms`): pages and posts (drafts, publishing now or at a time ahead with
    `publish` as a permission of its own, a revision kept at every save and restorable, a save
    from an older version refused, translations linked between Arabic and English, an old address
    of a published entry leading to its new one), post categories and tags, a media library
    (images and PDFs checked by their bytes, sized, kept on a disk or in any S3-compatible bucket,
    a file in use never deleted), header and footer menus per language, the site's settings,
    redirects, and contact messages emailed to the site's address in the background. The public
    site's routes under `/site`: no sign-in, published content only, search that matches Arabic
    spellings, the sitemap's and the feed's data, previews of drafts by a signed link.
    `pnpm db:seed` makes a first site (home, about and privacy pages, a post, menus) once.
  - The admin (`apps/web`): a «الموقع» group with pages and posts (a block editor with
    formatting buttons, publishing and scheduling, history, preview), categories, the media
    library (upload by button or drop), menus, settings, messages and redirects.
  - The public site (`apps/site`, new): server-rendered with React Router, Arabic at the root and
    English under `/en`, a simple design to make your own: home, pages, the blog with categories
    and tags, posts, search, the contact form, previews, sitemap, RSS and robots.txt, SEO and
    link-preview tags on every page. It is one of the apps `create-rawasi` asks about (`--apps`
    takes `site`; `all` includes it); a project without it keeps the API's CMS and its admin.
  
  New environment variables in the API: `SITE_URL`, `MEDIA_BASE_URL`, `MEDIA_MAX_MB`,
  `STORAGE_DRIVER` (`local` or `s3`), `STORAGE_DIR`, `S3_*`. In production the API refuses
  `STORAGE_DRIVER=memory` and a `SITE_URL` or `MEDIA_BASE_URL` on localhost.
- 2764b1b: `create-rawasi` asks where the database runs: in Docker (PostgreSQL and Mailpit, the default) or
  your own PostgreSQL at the address you give (`--db docker|local`, `--database-url`). It always
  writes `apps/api/.env` with fresh secrets (`--no-env` to skip), and after installing it can set up
  the database at once (`--setup`, on with `--yes`). The starter gains `pnpm db:setup` (the
  containers with Docker, the Prisma client, the migrations and the seed; safe to run again) and
  `pnpm dev` (the API, the web app and the site together), written for the apps and the database
  chosen. The library gains `database` on `createApp`, `values` on `prepareEnv`, `isDatabaseUrl` and
  `defaultDatabaseUrl`; `nextSteps` takes `database` and `ready` in place of `envReady`.
  
  Fixed: the starter's API refused to start from its own `.env.example` (`API_URL=`, `S3_ENDPOINT=`
  and `PAYMENT_WEBHOOK_SECRET=` left empty); an empty value now counts as not set.
- 5abdb59: `create-rawasi` asks, in a terminal: where the project goes, the name people see, which apps (API +
  web + phone, API + web, API + phone, or the API alone), whether to write `apps/api/.env` with fresh
  secrets and the first administrator's password, to install the packages and to start a git
  repository. Each question has an option for scripts and CI: `--apps`, `--env`, `--install`,
  `--git` and `--yes`; without a terminal and those options it makes the same project as before.
  The library gains `apps` on `createApp`, `parseApps`, `prepareEnv` and `nextSteps`.
  
  `make:page` writes screens only into the apps a project has (`apps/web`, `apps/mobile`, or both),
  and refuses a project with neither.
- b247174: The starter is built on organizations (@rawasi/nest-organizations). Every customer is an
  organization with its own members, roles (which its own people edit, starting from an owner, a
  manager and a member), invitations and teams; a route naming an organization key acts in the one
  sent in `x-organization-id`, and its queries filter by it. The permission catalog marks the
  platform's keys (the site's content, `/platform`: every organization, every account and the staff
  roles) apart from each organization's. Subscriptions belong to the organization, its plan's
  `members` limit counts invitations, and invoice emails go to its owners. `SIGN_UP=open` lets anyone
  sign up (an account and its organization); closed (the default), the staff take organizations on
  and people join by invitation, a one-company app keeping the seed's organization. New tables and
  migrations (organizations, organization roles, memberships, teams and their members; invitations
  now per organization; `roles` are the staff's), the organization error codes in Arabic, and e2e
  tests that one organization never sees another's members, roles, teams or invitations.
- f6882f9: The starter's phone app gets «حسابي» under «المزيد»: changing the password (the other devices are
  signed out), two-step sign-in (the setup opens the authenticator app on the phone itself through
  `otpauth://`, with the QR code and the key for another device; the recovery codes are shown once
  and shared to keep; turned off with a code or a recovery code), and the signed-in devices (paged,
  any but this one signed out after a yes, or all the others at once).
- 2a3387e: The starter has subscriptions: the plans (`apps/api/src/modules/billing/plans.ts`), «my
  subscription» in the web and phone apps (subscribe, pay on the payment gateway's page with the card
  kept, move to another plan, cancel and take it back, forget the card, the invoices), the gateway
  from `PAYMENT_DRIVER` (Tap, PayTabs or Moyasar), its webhook, renewals charged to the kept card by
  a daily job, and an email when an invoice waits for payment. Three tables and their migrations,
  the `subscriptions:view|update|manage` permissions (the default role manages its own
  subscription), the error codes in Arabic, and e2e tests with a stand-in gateway.

### Patch Changes

- Updated dependencies [5abdb59]
- Updated dependencies [b247174]
- Updated dependencies [2a3387e]
  - @rawasi/make@0.19.0

## 0.18.0

### Minor Changes

- 2efa5e6: The starter gets the account basics, in the API, the web app and the phone app:
  
  - **Invitations by email:** an administrator (`users:create`) invites someone with a role; they get
    a one-time link (`APP_URL/invite#<token>`, valid 7 days, only its hash kept) where they write
    their name and choose their password, and are signed straight in. Pending invitations are listed
    on the people page, to send again (a new link) or cancel.
  - **Password reset:** a six-digit code to the account's email or Saudi mobile (`@rawasi/nest-auth`
    `OtpChallenges`: once, for a few minutes, a few tries), made and sent by a background job so the
    answer never says whether the account exists; a reset signs out everywhere. Codes typed in
    Arabic-Indic digits work. People get an optional, unique `mobile`.
  - **Two-step sign-in (TOTP):** setup with a QR code, turned on with a code, ten recovery codes shown
    once; the secret sealed with `SecretBox` (`ENCRYPTION_KEYS`), a code never accepted twice, five
    tries per person per five minutes. Sign-in answers `MFA_REQUIRED`, then takes `code`. An
    administrator can turn it off for someone who lost their phone (`twoFactor: false`).
  - **Signed-in devices:** every sign-in is a session (the refresh tokens' family, with the device's
    name); access tokens carry it and are refused the moment it ends. «حسابي» lists them, signs one
    out, or every other one; a password change signs out the other devices.
  - **Sending:** `@rawasi/notify` in the API: `EMAIL_DRIVER` (`smtp`, `resend`) and `SMS_DRIVER`
    (`unifonic`, `4jawaly`, `taqnyat`, `msegat`), bilingual templates; Mailpit in `docker-compose.yml`
    catches development emails, and the browser tests read the invitation from it.
  
  New settings: `ENCRYPTION_KEYS` (required), `APP_NAME`, `APP_URL`, `EMAIL_*`, `SMTP_*`,
  `RESEND_API_KEY`, `SMS_*`. `--title` also names the app in the API's emails (`APP_NAME`).

### Patch Changes

- @rawasi/make@0.18.0

## 0.17.0

### Patch Changes

- @rawasi/make@0.17.0

## 0.16.0

### Minor Changes

- First release as Rawasi, public on npm under the MIT license.
  
  **Breaking, for projects that used these packages before:** the packages are `@rawasi/*`; the
  starter's CLI is `create-rawasi` (`npm create rawasi@latest my-app`); the generator's command is
  `rawasi` (`pnpm rawasi make:module …`, `make:page`, `make:job`, `remove:module`, `vendor`), and
  the marker comments it writes at are `// rawasi:…`. Rename the imports, the scripts and the marker
  comments to move a project over.
  
  Installs need no registry token or `.npmrc`: the starter's Dockerfile and CI no longer take one,
  and `rawasi vendor` stays for keeping the packages in a repository instead.

### Patch Changes

- Updated dependencies
  - @rawasi/make@0.16.0
