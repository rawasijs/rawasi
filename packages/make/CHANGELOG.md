# @rawasi/make

## 0.38.0

### Minor Changes

- 77b14f8: Security fixes, and every dependency brought up to date. Please upgrade.
  
  **Fixed**
  
  - **`rawasi mcp`: `database_query` could do more than read.** With a superuser in `DATABASE_URL` (the project's own PostgreSQL and the Docker one), a read-only transaction still let a query run a program on the computer or read and write its files. It now runs as `rawasi_reader`, a login it makes that only reads the tables, and takes only statements that read. The same on MySQL and MariaDB.
  - **A small `.xlsx` could take the API down.** A file made to swell when unpacked, or with cells in Excel's last column, used gigabytes of memory. It is refused (`SHEET_TOO_LARGE`), and no empty cell is kept for the columns before a far one.
  - **Trials without end.** Cancelling and subscribing again gave a new trial every time. A subscriber has one; `subscribe(…, { trial: true })` gives another.
  - **A large invoice cleared by paying a small one.** Of two plan changes asked for at once, paying the smaller left the subscription active with the larger unpaid. It stays due, and the plan is not changed while an invoice is open (409 `SUBSCRIPTION_NOT_CHANGEABLE`).
  - **MCP tools:** a path parameter of `..` sent the call to another route than the one shown to the person who confirmed it. Refused.
  - **`@rawasi/server`:** 6to4, Teredo and site-local IPv6 addresses are private to `assertSafeUrl`; `SecretBox` opens a value with a whole tag only. **`@rawasi/whatsapp`:** `verifyWebhookSignature` refuses everything while the secret is empty.
  - **In the starter:** a webhook is sent to a new address only by someone who may see all it is told of; a second Yes to the assistant runs nothing again; an API key no longer ends its person's delegation; the words of a page's section shown between dates are out of the site's search and summaries (a page saved before keeps them until it is saved again); large files of the media library go out a piece at a time instead of whole from memory; the counts of visits and missing addresses are limited to 300 a minute for one address; the development database and Mailpit listen on 127.0.0.1 only; the app cannot be framed by another site, with or without `connections`.
  
  **Added**
  
  - **`safeFetch` in `@rawasi/server`**: `fetch` for an address a person gave. The address the connection opens is checked too, so a name that turns private after the check (DNS rebinding) gets nowhere. Webhooks, the AI model's address and conversions go through it (a `fetch` or `http` you pass is used as before).
  - **`addressKey`** counts an IPv6 by its /64: one line has more addresses than any limit. `RedisThrottlerStorage` takes a `fallback`, which counts while Redis is down.
  - **In the starter:** the web app's built page carries a Content-Security-Policy (`apps/web/content-policy.ts`: add there what you load from another address); the rate limits are counted in Redis when there is one, the same for every instance; Caddy says HTTPS only (HSTS), and no other site may frame the public site; the API's and the site's containers run with no capability; Dependabot proposes updates each week.
  
  **Upgrades**
  
  - BullMQ 6 in the starter, with `ioredis` beside it (BullMQ no longer brings its own). `@rawasi/nest-jobs` takes 5 or 6.
  - Nodemailer 11: an address it refuses fails for good, instead of being tried again as if the server were down.
  - NestJS 12.8, Expo 58.1.5, React Router 8.5.5, Vite 8.4.6 and the rest; pnpm 10.34, and GitHub's actions at their current versions. `pnpm audit` finds nothing, in this repository or a new project.

### Patch Changes

- @rawasi/arabic@0.38.0
  - @rawasi/shared@0.38.0

## 0.37.0

### Minor Changes

- 7ce4c38: Webhooks: your other systems told of what happens, a new optional feature of the starter (`webhooks`; add it with `pnpm rawasi add webhooks`).
  
  - **In the settings,** the team writes a system's address and picks what it is told of. Each delivery is signed, tried again for 15 hours, and kept a month with how it was answered. A system that fails 20 times in a row is turned off, and whoever added it is told.
  - **What there is to be told of:** payment links paid and refunded, approvals decided, invoices issued, and every generated module's records: `make:module` writes it into new ones. A module of your own joins with `WEBHOOKS`' `kind` and `happened`. Ids and statuses go out, never a person's name, mobile or email.
  - `@rawasi/webhooks` ships its guidelines for AI coding tools, and `rawasi ai:install` writes a `rawasi-webhook` skill.
- 66033b6: The admin (`apps/web`) in English too: whoever wants it chooses it from the look menu or the sign-in page, on their own device. Its direction, dates, amounts, icons and the API's messages turn with it; what people wrote stays as it is. Arabic is still what it opens in, and the phone app is in Arabic.
  
  - The words are in `packages/strings/src/en.ts`, beside `ar.ts`: TypeScript and a test say when one is missing. They are fetched only by whoever reads English.
  - `make:page` writes a module's words in both files, the English from its fields' names. A project made before has the Arabic file alone, and `make:page` goes on as it did there.

### Patch Changes

- @rawasi/arabic@0.37.0
  - @rawasi/shared@0.37.0

## 0.36.0

### Minor Changes

- da5b713: Approvals: the new `approvals` feature (`pnpm rawasi add approvals`; it needs `accounts`).
  
  - **Kinds of requests** («طلب شراء», «إجازة») with their path, set in the web app with no code: who agrees at each step (people or roles), how many of them, and only over an amount.
  - **People ask and others decide** under «الموافقات», with what waits counted in the menu and on the home page, an email and a notification at each turn, and a reminder every morning. Someone away hands theirs to another for some days.
  - **Nobody approves their own request**, nor does a connected program approve any. A request with a step nobody could finish is refused as it is sent.
  - **A module's own record waits for a yes** with `@Inject(APPROVALS)`: `kind()` once, then `ask()`; the `rawasi-approval` skill says how.
  - Keys: `approvals:view`, `create`, `view-all` and `approval-types:*`. New organizations' members start with `approvals:create` beside what they could view.
- 495dbe4: Articles that write themselves: the new `articles` feature (`pnpm rawasi add articles`; it needs `cms`).
  
  - **On the days the team picks, or when asked**, the AI model writes a post from the site's pages they pick, a link (a feed or a page) or a list of topics. An idea is written of once. It writes nothing by itself until days are picked.
  - **The API checks each article**: figures nobody gave, sentences copied from the source, a post like another, forbidden words, links, length and search details. A person publishes it; in automatic mode only one that passed every check goes out by itself.
  - **An outside page's text is data to the model**, whose only tool hands an article over; links that are not to the site's own pages are taken out. A wrong fact in a source is not caught: use sources you trust.
  - 75 riyals a month to start with, and 15 articles asked for a day at most. Permissions `cms-articles:view`, `update` and `write`; publishing one needs `cms-posts:publish`.
- 3030723: Backups that are really tried, and a word when something breaks.
  
  - **Backups** (`deploy/`): every night the database (PostgreSQL, MySQL or MariaDB) and the uploaded files, the last 7 days and 4 weeks kept, and once a week one is restored into a database of its own to know that it works. `pnpm prod:backup`, `pnpm prod:backups` and `pnpm prod:restore <name>`. With `BACKUP_S3_*` in `deploy/.env`, each goes to any S3 too, encrypted with `BACKUP_PASSWORD` (`pnpm prod:init` makes one; a project made before adds it by hand).
  - **Problems** (`modules/problems`, `/platform/problems`, `problems:view` and `update`): unexpected errors of the API, jobs that failed for good, pages of the web app that broke, backups that failed or are late, a disk nearly full. Each is kept once with how often it was met and nothing of what the person sent; the staff are told by email and in the app once, and again when it comes back after «resolved».
  - `setupApp`'s (and `AllExceptionsFilter`'s) `onError` hears of every answer of 500 and above, with the route as declared; a `JobRun` has its `cause`.
  - The notifications a person may turn off offer the staff's own only to those who are sent them.
  - `deploy/Caddyfile.one-domain` no longer keeps the starter's markers in a project.
- e92925a: Claude, ChatGPT, Gemini and a company's other systems work in the app, each as the person who let it in: a new optional feature, `connections` (needs `accounts`), on in a new project and added to one with `pnpm rawasi add connections`.
  
  - **An MCP server** at `/api/v1/mcp` over the API's own routes: any route that names its permission is a tool, a generated module's too. Programs sign in by OAuth 2.1 (discovery, dynamic registration, PKCE, rotating tokens), and a page asks the person what to allow: read only, read and write, everything that can be given, or one by one.
  - **API keys** for other systems, shown once, with a page that documents every route a key opens and the same as an OpenAPI file.
  - **Never past the person:** a program does what they ticked and may still do today, never a people-only permission. Stopping the account, or leaving the organization, stops it at once. With organizations a program works in the one it was made in; the staff's have `/platform/connections`.
  - **What each program asked for** (the route, the record, the outcome; never the contents) is kept 90 days, and the activity log names the program beside the person (`via`). Filtering the log by a person shows what their programs did too.
  - New keys: `connections:*` and `platform-connections:*`, for people only. An organization's owners hold theirs at once.
  
  **In a project you host behind a proxy of your own,** send `/.well-known/oauth-*` to the API beside `/api` (`deploy/Caddyfile` does). `API_URL` is the address programs connect to when the API is on a domain of its own; empty, it is the web app's.
  
  The guide: «Claude, ChatGPT, Gemini and your other systems».
- 7d0fe4a: Payment links: the new `payment-links` feature (`pnpm rawasi add payment-links`; it needs `accounts`).
  
  - **An amount asked of a customer**, sent by WhatsApp, email or SMS and paid on a page of its own (`/pay/<token>`) through Moyasar, Tap or PayTabs. Money that came another way is written down.
  - **Each organization's own gateway**, its keys sealed and tried from the admin, apart from the one its subscription is paid through. A pretend gateway tries the whole way while developing.
  - **Paid on the gateway's word alone**, for the very amount: asked when the payer comes back and twice after, or told by its webhook. One paid twice is told.
  - **Refunds**, all or part, never more than was paid and never sent again by themselves when an answer is lost. With `approvals`, the team sets who agrees to them.
  - **An issued invoice, or any module's record**, is paid from a link with `@Inject(PAYMENT_LINKS)`: `kind()` once, then `ask()`; the `rawasi-payment-link` skill says how.
  - Keys: `payment-links:view`, `create`, `update`, `refund` and `payment-link-settings:*`.
- 3030723: What is deleted can come back, for 30 days.
  
  - **The trash** (`modules/trash`, `@Inject(TRASH)`): pages, posts, categories, files, redirects, shared sections, forms, messages, ad spend, attachments, teams and draft invoices are kept as they were when deleted, with what was deleted with them and what pointed at them. `/platform/trash` holds the app's own and `/trash` each organization's; both are in the settings.
  - **Who**: `platform-trash:view|update` and `trash:view|update`, besides the record's own keys: its `view` to see it there, its `delete` to bring it back or delete it for good. A record whose name or address was taken since answers `TRASH_TAKEN`, and one whose parent is gone too `TRASH_PARENT_GONE`.
  - A file stays in the storage until its record is gone for good.
  - `make:module` deletes through the trash in a project that has it.
- 2d06d8b: A chat for the site's visitors: the new `visitor-chat` feature (`pnpm rawasi add visitor-chat`; it needs `cms`).
  
  - **It answers from what the site publishes and nothing else**, with links to its pages, and is off until someone turns it on from «محادثة الزوار» in the settings. The model can read published text and open a form; a visitor's words cannot take it to a draft, a setting or a message.
  - **A number written in a question never reaches the model or the kept chat.** A name and a mobile left in the chat become a message of the site, with where the visitor came from and who goes back to them, where the project has those features.
  - **Limits** per chat, per visitor and for everyone a day, and 75 riyals a month to start with. Without the same `SITE_API_KEY` in the API and the site, all visitors count as one.
  - What was asked is under «محادثات الزوار» for 90 days (`visitor-chat:view` and `delete`), its settings under `visitor-chat-settings:view` and `update`.

### Patch Changes

- 460eaf7: Moving a schema to MySQL or MariaDB no longer breaks the opening line of a model that has a text field called `model`.
- c13816d: The addresses visitors asked for in vain, each a press away from a redirect.
  
  - «عناوين طُلبت ولم توجد», from the redirects page (`GET /cms/missing-paths`, with `cms-redirects`): what visitors asked for and the site does not have, the most asked for first, with the page that led there. «حوّله» starts a redirect from it, and saving one takes it off the list.
  - The site tells the API (`POST /site/missing`) of an address no page, post or redirect answers. Nothing is kept about who asked; what robots try is not counted; the list holds 2000 at most, the least asked for making room; and the nightly job `prune-missing-paths` forgets one nobody asked for in 90 days.
- 2d10cc3: Pages in folders: `/services/<slug>`.
  
  - A page has a `folder` («المجلد» in its settings): a slug, never one of the site's own addresses. Its slug stays its own in its language, so a page that enters a folder or leaves one is still opened by every link to it, and its address before answers 301 to the one it has.
  - An address is made in one place, the API's `sitePath`, and answered as `path` with pages and posts, their translations, search results and sitemap entries, and in `CMS_MOVED`'s `meta`. The site and the admin link to that `path`; `sitePaths.page` takes the folder too. The site has the route `/:folder/:slug`, in both languages.
  - In a project that has the CMS already, `entryLanguages(entry)`, `pathOf(entry)` and `missing(error, { client, request, url })` no longer take the kind or the language.
- @rawasi/arabic@0.36.0
  - @rawasi/shared@0.36.0

## 0.35.0

### Minor Changes

- b44cdb0: What a list opens takes the page: every record in the admin has a full-width page at an address of its own, instead of a narrow pane at the side.
  
  - **The starter's web app:**
    - Categories, redirects, messages, files, members, invitations, teams, roles, accounts, organizations: each opens at `/<list>/<id>` (and `/<list>/new`), so its link can be copied, a reload keeps it, and the way back leads to the list as it was left. Its fields use the page's width, with what is known about it beside them.
    - `components/records` is what they are made of, for a project's own screens too: `RecordsPage` (search, filters, paging, the publish switch, the order, Excel; each row a card on a phone), `OpenRecord` and `RecordPage`, `useRecord`, and the fields.
    - One bar saves a page (`SaveBar`): in sight while something is unsaved, at Ctrl S too, and leaving the page asks first.
    - What is set once in a while is on one page, «الإعدادات» (`layout/settings.ts`), and the menu keeps what is used every day.
    - A page that breaks is replaced by a message and a button, the menu still beside it; after a release, an open tab loads itself again when it needs a file that is gone.
    - Pickers search the API and load more as they are scrolled; ZATCA's exemption reasons are one of them.
  - **The starter's API:** `GET /cms/redirects/{id}`, `GET /audit/entity-types` (the kinds of records in the log, named in Arabic: `entityLabel` in its entries), `GET /invoicing/invoices/exemption-reasons`.
  - **`rawasi make:page`** writes the same: the list with every filter the module has, and a page for each record. A project made before this gets the screens in the shape it has. On the phone, the list of a module people only look at passes its lint.
  
  A project made before keeps its screens as they are.
- 16b7f06: Three more skills for AI coding tools, given by `rawasi ai:install` and `ai:update` to the projects they are for:
  
  - **`rawasi-site`** (a project with the public site): a new section in the page builder, a page of the site's own, a form visitors send; and first, what is the manager's to change in the admin and never code.
  - **`rawasi-marketing`** (with `marketing`): a booking or a payment of the project's own counted in the report and told to the ad platforms.
  - **`rawasi-follow-up`** (with `follow-ups`): a record of the project's own given to someone, who goes back to it on its day.
  
  `AI_SKILLS` may name an app by its folder (`apps/site`) beside the features a skill needs.

### Patch Changes

- ea0e800: A request no longer fails on what a database cannot keep, or on what no form sends: it is cleaned, or refused with a 400 that names the field.
  
  - `cleanText` takes out U+0000 and half an emoji: PostgreSQL refuses the one in any text and Prisma the other, so a visitor who asked for `/%00` was answered with a 500. `cutText` cuts a text to fit a column or a log without leaving half an emoji at its end, and the delivery log, the conversations' titles and the files' names use it.
  - `cleanInput` answers a body nested more than a hundred levels deep with a 400 instead of running out of stack, and a list's `page` past what a database counts to is refused.
  - `@IsOmittable()`: a field that may be left out, never null. `@IsOptional()` lets null through, and a change then met a column that cannot be empty. `UuidLookupQueryDto` is a picker's query whose `includeIds` are uuids.
  - The generated modules refuse null for what a record must have, and an id that is none in their pickers. In a module made before, write `PartialType(CreateInvoiceDto, { skipNullProperties: false })` in its update DTO, and `UuidLookupQueryDto` in its controller's `lookup`.
  - New projects have a test that asks every route of the API's document such questions, those of the modules added later too.
- 913ced8: `mysqlMigration` gives a new JSON column its default for the records already there (`UPDATE … SET … = '[]'` after the `ALTER TABLE`). Prisma leaves it out, and MariaDB keeps an empty text in them, which no reader takes for JSON.
- 3269531: A new feature, `follow-ups` (it needs `accounts`; `rawasi add follow-ups` in a project made with this version): who goes back to each request, on which day, and what was said, so that none is forgotten.
  
  - **«المتابعات»:** opens on what waits today, the late first, with WhatsApp, a call and an email beside each name, and «تمت» in the row with an undo. What is coming, what has no day yet and what is done are a press away; everyone's, one's own, nobody's or one person's. A name is found in either language, and a mobile.
  - **On the message's own page:** who it belongs to and the day to go back to it (today, tomorrow, next Sunday, in a week, or any day), each saved as it is pressed; under it the team's notes, and each decision with who made it.
  - **Nobody has to remember:** whoever a message is given to is told by email and in the app, every morning at 7:20 each person is told how many wait for them, and the home page shows theirs.
  - **A project's own bookings and quotations** are followed with one call after their commit (`followUps.opened('bookings', booking.id)`), an entry that says whose they are, and two components on their page.
  - **The API:** `/follow-ups`; two migrations (`follow_ups`, and `cms_messages_follow_ups` with the site's content) and one permissions' resource (`follow-ups`: `view`, `update`). `pnpm db:demo` adds a customer service role and shares the messages out among its people.
  
  In every project:
  
  - **A list may open on its states, each with its count** (`tiles`, above the search), a picker may have the choices most made beside it (`quick`), and rows of different kinds may each open a page of their own.
  - **What one press in a row does can be taken back:** `toast(message, undo)`. The short messages show in the middle of the screen, off the menu.
  - **`ContactLinks`:** WhatsApp, a call and an email to a person, the same in a row and on a page.
  - **What happened with a record since** has its place on its page (`story`), read last on a phone.
- Updated dependencies [dbb53c5]
- Updated dependencies [ea0e800]
  - @rawasi/shared@0.35.0
  - @rawasi/arabic@0.35.0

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

- Updated dependencies [73f426c]
  - @rawasi/arabic@0.34.0
  - @rawasi/shared@0.34.0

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
- 61fbf30: `rawasi make:module`, `make:job` and `remove:module` run from anywhere in a project, not only from `apps/api`.
  
  The command that checks a project is `pnpm rawasi doctor`: `pnpm doctor` is pnpm's own, so the starter's script of that name never ran.

### Patch Changes

- Updated dependencies [3ded8b3]
- Updated dependencies [3ded8b3]
  - @rawasi/shared@0.33.0

## 0.32.1

### Patch Changes

- @rawasi/shared@0.32.1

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

- @rawasi/shared@0.32.0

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
  - @rawasi/shared@0.31.0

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
  - @rawasi/shared@0.30.0

## 0.29.0

### Minor Changes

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

## 0.28.0

### Patch Changes

- 9c10c9b: A new starter feature, `whatsapp` (needs organizations): each organization connects its own
  WhatsApp Business number (checked with Meta, its token sealed), reads its customers' conversations
  and replies from the web app, free text within the 24 hours and an approved template after them.
  Meta's signed webhook keeps every message with the organization whose number it reached
  (`WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`). `create-rawasi --features …,whatsapp` and
  `rawasi add whatsapp` know it.

## 0.27.0

### Patch Changes

- 7a37ae8: `@rawasi/ai`: prompt caching on Claude, on by default (`AnthropicModel`'s `cache: false` turns it
  off). Each turn of a tool loop or a conversation reads the tools, the system and what was said from
  Claude's cache, at a tenth of the price. `Usage.inputTokens` stays every input token billed, with
  `cachedInputTokens` and `cacheWriteTokens` beside it; an OpenAI-compatible provider's own cached
  tokens are read too. The starter's assistant counts cached tokens at a tenth against
  AI_MONTHLY_TOKENS.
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

## 0.26.0

### Minor Changes

- 30ad3f9: `rawasi ai:install` / `ai:update [--check]`: what AI coding tools read in a project, each in its
  own format (Claude Code: a marked block in CLAUDE.md and skills in `.claude/skills` for the
  features the project has; AGENTS.md beside each CLAUDE.md; Cursor's `.cursor/rules`; Copilot's
  instructions), from the project's CLAUDE.md files and the guidelines of the @rawasi packages
  installed, at their versions. What the project wrote itself is never touched. create-rawasi asks
  which tools (`--ai`) and writes them once installed; the starter has `pnpm ai:update`.
  
  Each package now ships `ai/guidelines.md`: how it is meant to be used, for an AI coding tool.
- 0bce4cf: `rawasi mcp`: the project's own MCP server on stdio, for the AI coding tools working on it, read
  only:
  
  - `project_info`: the features, apps and package versions, the settings' names, never their values;
  - `list_routes` and `route_details`: the API's routes with their permissions, inputs and answers;
  - `database_schema`, and `database_query`: one statement on the development database, in a
    read-only transaction, 5 s and 100 rows at most;
  - `permissions` and `error_codes`;
  - `package_docs`: the installed @rawasi packages' docs and guidelines at their versions.
  
  `ai:install` registers it for Claude Code (`.mcp.json`), Cursor (`.cursor/mcp.json`) and Copilot in
  VS Code (`.vscode/mcp.json`), keeping the other servers there.

## 0.25.0

### Minor Changes

- 8c446ec: The AI assistant, a feature of the starter (`assistant`, in the wizard or `pnpm rawasi add
  assistant`): a person asks in their own words on «المساعد»; the model (`AI_PROVIDER`: Claude or
  any OpenAI-compatible API, through @rawasi/ai) reads through the API's own routes as that person
  (@rawasi/mcp's tools, only those their keys open, called over HTTP with their token and
  organization); a change it wants is shown with its exact inputs and runs only on the person's Yes.
  Each person's conversations, in the organization they act in; `AI_MONTHLY_TOKENS` caps an
  organization's month (`assistant:use`, for people only).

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
- a570fc8: `rawasi doctor` (`pnpm doctor` in the starter) checks what a project needs to run, in the order to
  fix it: Node and pnpm, the packages, `apps/api/.env` and its secrets, the database (answering, its
  migrations applied, started the way the project runs it), the Prisma client and the apps' ports;
  each problem with its fix, exit code 1 while one remains. Exports: `checkProject`,
  `formatChecks`, `readEnvFile`, `atLeast`, `databaseMode`.
- a570fc8: `rawasi` alone, in a terminal, asks what to make (a module, its screens, a background job, taking a
  module out) and each generator's input one question at a time: a module's fields with their type,
  Arabic label and whether they may be empty, a ref's module, an enum's values. It shows the same as
  a command, then offers to apply the migration, update the apps' types and write the screens at
  once. New exports for the questions: `fieldToken`, `fieldsText`, `fieldNameProblem`,
  `enumValues`, `labelsText`, `FIELD_TYPE_HINTS`, `apiRoot` and `apiModules`.

## 0.22.0

### Minor Changes

- b285ee3: Add a feature to a project after it was made: `pnpm rawasi add <feature>`.
  
  - `pnpm rawasi add accounts` (or `organizations`, `billing`, `cms`; the features they need come with them) runs `create-rawasi add` of the version the project was made with (`pnpm dlx`, or `--from` a built checkout).
  - A project's root `package.json` now says how it was made (`"rawasi"`: the version, apps, features, database, title and ports). `create-rawasi add` makes the starter twice that way, without and with the features, lays both out with the project's Prettier, and merges the difference into the project's files with `git merge-file`, keeping its own changes. Where both only added lines at one place (a generated module and the feature's, above a marker), both stay, the feature's first; lines both changed are left marked for a person.
  - `apps/api/openapi.json` and the package manifests are joined key by key (dependencies in name order), the API's types are made again from the joined document, the feature's migrations are renamed to run after the project's own, and `apps/api/.env` gets the settings it lacks, with fresh secrets and the first administrator's password. Then `pnpm install`; after it, `pnpm db:setup` and `pnpm verify`.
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

## 0.21.0

### Minor Changes

- 3b9bcc3: A project runs on its own PostgreSQL by default, with no Docker and nothing to install.
  
  - `create-rawasi --db embedded` (the new default; `docker` and `local` stay): the `embedded-postgres` package brings PostgreSQL 16 with `pnpm install`, `pnpm db:setup` creates it in `.data/postgres`, `pnpm dev` starts it first, `pnpm db:stop` stops it. It listens on 127.0.0.1 only.
  - `rawasi db start | stop | status` (@rawasi/make): runs it in the background from `DATABASE_URL` in `apps/api/.env` (its port, user, password and database), creating it the first time; as root it runs as the `postgres` user.
  - The CLI gives the database a free port when the starter's is taken (the project's own, or Docker's PostgreSQL and Mailpit), checks Node 22.12, offers to install pnpm when it is missing, waits for Docker to start instead of skipping, warns when the apps' ports are taken, and once the database is set up offers to start the project and opens the web app.
  - The starter's API prints emails and SMS codes in its terminal with `EMAIL_DRIVER=console` and `SMS_DRIVER=console` (the default in development now; both refused in production), so invitations and resets work with no mail catcher.
  - The phone app reaches the API on the computer running Expo, at the address it loaded from, when `EXPO_PUBLIC_API_URL` is not set: a phone on the same Wi-Fi works with nothing to configure.

## 0.20.0

### Minor Changes

- 89664a4: `make:module` keeps a module's records per organization in a project with organizations (the
  starter from this version): the table gets `organization_id` (cascading with its organization) and
  an index on it with `created_at`, the controller takes `@OrganizationId()`, the service and
  repository take it first, and every query filters by it, so another organization's record is never
  listed, read, changed or deleted. A ref is checked inside the same organization (a person,
  `ref:users`, among its members), the e2e spec acts in the test organization and tries each route
  and one ref from the other organization, and the organization's reverse list is added. Fields
  named `organizationId` or `organization`, and refs to organizations, are refused. A project made
  before organizations gets its modules as before. `remove:module` takes the module's keys off every
  organization's roles too.

## 0.19.0

### Minor Changes

- 5abdb59: `create-rawasi` asks, in a terminal: where the project goes, the name people see, which apps (API +
  web + phone, API + web, API + phone, or the API alone), whether to write `apps/api/.env` with fresh
  secrets and the first administrator's password, to install the packages and to start a git
  repository. Each question has an option for scripts and CI: `--apps`, `--env`, `--install`,
  `--git` and `--yes`; without a terminal and those options it makes the same project as before.
  The library gains `apps` on `createApp`, `parseApps`, `prepareEnv` and `nextSteps`.
  
  `make:page` writes screens only into the apps a project has (`apps/web`, `apps/mobile`, or both),
  and refuses a project with neither.
- b247174: `make:page` picks a person (`ref:users`) among the organization's members: the form's picker reads
  `GET /members/lookup`, which answers with the person's id, now that the starter keeps every account
  under `/platform/users`.

### Patch Changes

- 2a3387e: `make:page` reads the module's own list route (the shortest path ending in its name): a longer
  route that ends with the same name, such as `/subscriptions/mine/invoices` for an `invoices`
  module, no longer stands in for it.

## 0.18.0

No changes in this release.

## 0.17.0

No changes in this release.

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
