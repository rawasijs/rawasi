# apps/api — CLAUDE.md

The API every app talks to: NestJS + Prisma, started from `create-rawasi`. It owns every rule and
every write. The root `CLAUDE.md` covers the monorepo; this file covers the API.
Commands run in `apps/api`. The shared code (errors, pagination, auth guards, passwords, money,
dates, Arabic text) comes from the `@rawasi/*` packages: use them, never copy them. A gap there is
fixed in `rawasijs/rawasi`, not here.

## Structure

```
src/
├── main.ts  app.module.ts  bootstrap.ts   # bootstrap.ts is shared by main.ts and the e2e tests
├── config/        # env.ts: every setting, validated at start (never process.env in a feature)
├── database/      # PrismaService (one client), engine.ts (what each database writes its own way), health
│                  # (with accounts, name-search.ts: a name found in either language)
├── notify/        # Notifier (@rawasi/notify): EMAIL_DRIVER, SMS_DRIVER, every message's template (ar, en)
├── common/        # error-codes.ts, clock.ts (with accounts, permissions.ts: the catalog)
└── modules/<feature>/
    ├── <feature>.module.ts  <feature>.controller.ts  <feature>.service.ts  <feature>.repository.ts
    ├── interfaces/   # I<Feature>Service + token, I<Feature>Repository + token
    ├── dto/          # Create/Update/Filter + <Feature>ResponseDto
    └── tests/        # <feature>.service.spec.ts (repository mocked through its interface)
test/e2e/          # <feature>.e2e-spec.ts: the real app on a real database
prisma/            # schema.prisma, one migration per table, seed.ts (idempotent; with accounts, demo/)
```

<!-- rawasi:feature accounts -->

`auth` is the account: sign-in (with the authenticator code when two-step sign-in is on:
`MFA_REQUIRED`, then `code`), sessions (one per signed-in device; the access token carries its id
and is refused the moment it ends), password reset (a code made and sent by the `send-reset-code`
job, so the answer never says whether the account exists) and change, two-step sign-in (the secret
sealed with `ENCRYPTION_KEYS`, a code never accepted twice, recovery codes, a few tries per person),
passkeys (WebAuthn with @simplewebauthn: bound to `APP_URL`'s host, the device always checks who holds it, so
one stands for the password and the code; a challenge is answered once; `test/e2e/device.ts` is a device in
software).
What a person may do is what their staff role (`users.roleId`, edited under `/platform/roles`)
holds, or everything for `isAdmin`; every account is under `/platform/users`. `SIGN_UP=open` lets
anyone sign up (`/auth/sign-up`: an account holding no role until one is given); closed, the staff
add the accounts. The SecretBox (`config/`) seals what is kept secret in the database.

<!-- rawasi:end accounts -->

<!-- rawasi:feature organizations -->

**Organizations.** Every customer is an organization (`modules/organizations`), with its own
members (`members`), roles (`roles`, which its own people edit), invitations (`invitations`) and
teams (`teams`). A route that names an **organization key** acts in the organization the request
sends in `x-organization-id`: `@rawasi/nest-organizations` (`OrganizationAccessModule` in
`app.module.ts`) checks the caller's role there on every request, and the route takes its id with
`@OrganizationId()`; **every query of such a route filters by it**. Keys marked `platform` in
`common/permissions.ts` are the app's own staff's (their staff role, `users.roleId`, or
`isAdmin`): the site's content, and under `/platform` every organization, every account and the
staff roles. A staff role's organization keys count in every organization (support). The owners'
rules (one owner at least, only owners touch owners, nobody changes their own role, nobody gives
keys they do not hold, the plan's `members` limit) come from the package. `SIGN_UP=open` lets
anyone sign up (`/auth/sign-up`: their account and their organization) and make more; closed, the
staff take organizations on (`/platform/organizations`) and people join by invitation. A member may
be given keys, or have some taken, on top of their role there (`memberships`, `/members/:id/access`);
an owner holds every one, and what the staff took from an account counts for its staff role only. A
one-company app keeps the seed's organization (named `APP_NAME`) and needs nothing else.

`invitations` emails a one-time link (`APP_URL/invite#<token>`, only its hash kept); accepting it
adds the person to the organization (someone new writes a name and a password; someone who signs
in already just joins). In the e2e tests, `resetDatabase` makes two organizations and their
people, and `bearer(token)` acts in the test organization (`bearer(token, id)` in another, `null`
in none).

<!-- rawasi:end organizations -->

In the e2e tests, `createTestApp()` is the real app on the test database, `resetDatabase` empties
every table and `sent(app)` gives what was emailed or texted (the `log` drivers keep it in memory).

<!-- rawasi:feature accounts -->

`resetDatabase` also makes the test people (`admin`, `viewer`, `inactive`, `other`),
`bearer(token)` gives a request's headers and `tokenFor(app, prisma, email)` a session without the
sign-in route and its rate limit.

<!-- rawasi:end accounts -->

<!-- rawasi:feature billing -->

`billing` is plans and subscriptions (@rawasi/nest-subscriptions): the plans in
`modules/billing/plans.ts`, the routes under `/subscriptions` (my subscription and its invoices,
everyone's for `subscriptions:manage`), payment on the gateway's page (tap,
paytabs or moyasar, set in the admin or `PAYMENT_DRIVER`; `PAYMENT_GATEWAYS` in `payments/`, a
stand-in in the e2e tests: `current()` at each use, `earlier()` for what began before a change), the gateway's
webhook (the app is created with `rawBody`), renewals charged to the kept card by the daily
`run-renewals` job, and the `send-invoice-due` email to the organization's owners.
`@RequiresFeature('exports')` guards a route by what the plan opens; `PLAN_LIMITS` tells the rest of
the app the plan's `limits`. Who pays is the organization the request acts in.

<!-- rawasi:end billing -->
<!-- rawasi:feature cms -->

`cms` is the site's content, one module with a folder per part: `pages` and `posts` (blocks
checked by `@rawasi/cms`, slugs made from titles and numbered, drafts, `publish` its own
permission, `publishedAt` ahead = scheduled, a revision at every save in `cms_revisions`, a save
from an older `version` refused with CMS_EDIT_CONFLICT, translations by `translationOfId`, an old
address of a published entry kept in `cms_old_slugs` so `/site` answers CMS_MOVED), `categories`,
`look` (the identity: colours, fonts, logos, header, the footer with its map, pictures and licences) and `seo` (the site's search settings, a
local business's hours and place, each entry's score, and `IndexNow`: every live change of a page or
post queued as `cms-indexnow`, its key at `GET /site/indexnow`), `tracking` (the platforms' codes and how the
visitor is asked first, read whole by `readTracking`), `sections` (the types a page is built from, described in `common/sections.ts`: what is
saved is checked against them; a project's own section is added there), `media` (uploads checked by their bytes, an SVG kept as `cleanSvg` writes it, through `@rawasi/storage`, `STORAGE_DRIVER` local or s3,
films up to `FILM_MAX_MB` with their still, served at `/site/media/<key>` in the ranges asked for, a file in use refused deletion: `/cms/media/:id/uses` says where), `menus`, `settings` (with the offices, `readOffices`), `words` (the words the site says by itself that the staff changed, by their key in
`packages/strings/src/site.ts`: only the changes are kept, in `/site`'s `words`), `redirects`, `missing` (the addresses visitors asked for in vain, `POST /site/missing`: counted by path without who
asked, robots' tries left out, 2000 at most, forgotten after 90 days by `prune-missing-paths`; a redirect
from one takes it off the list),
`shared-sections` (a section kept once, on
every page whose `shared` section names it: `withShared` puts it in its place before a visitor reads a body), `forms` (the questions the staff build, in both languages: `readAnswers` checks what is sent against
them, each answer kept with the message), `messages` (what visitors send from the contact page or a page's own request form, with that page:
`pageId`; the `cms-message-received` job emails whoever its form names, else the site's address) and `site`
(the public routes: `@Public`, no throttling on reads, published content only). An entry's address is made in
one place, `sitePath` in `common/content.ts`, a page's with its `folder` (`/services/<slug>`), and answered as
its `path`: an app links to that. A slug is the page's own in its language whatever the folder, so a link that
says another folder still knows its page (`placeOf`), and the site sends it on. Tables, routes (`/cms`, `/site`) and permissions (`cms-*`) are
prefixed: a generated module never collides with them.

**The words of a site already running** are corrected by `pnpm db:texts` (`prisma/content/changes.json`:
what a page said, what it says now): the seed never touches a page that is there. It tells what it would
change, `--save` changes it, only where the old words still are, with a revision of each page.

**The site's links** (`cms/links`): each page and post keeps the pages its body leads to
(`links`, written at every save), so what leads to an address (`/cms/links/sources`: menus, the
identity's buttons, redirects, pages, posts), what a picker offers (`/cms/links`) and the links that
open nothing (`/cms/links/broken`) are a query each. An address of the site is a `LinkTarget`: its
name and whether visitors find it (`open`, `scheduled`, `draft`, `archived`, `closed`, `missing`).
Visitors get only links that open: `visitorLinks` leaves out of the menus, the header's and footer's
buttons and the notice what leads to a page not open yet, and gives the identity's links in their
language. A new place that holds links goes into `links.repository.ts` too, or a page would say that
nothing leads to it.

**What a section names besides pages and files** (a form, a shared section) is a `pick` field: its `from` is a list in `LISTS`
(`common/content.repository.ts`), checked at every save and kept beside the body (`uses`), so `usedIn`
says what shows a record and `CMS_IN_USE` keeps it from being deleted. A list of the project's own is a
line there and one in the web app's `PICKS`.

**What the site itself has** is in `common/site-pages.ts` (home, blog, contact, search, and the
contacts `/whatsapp`, `/call`, `/email`) and `options` (`cms_settings.options`, read whole by
`readOptions`): each of its pages open or closed with words of its own, the WhatsApp button, the
closed sign. A closed blog is closed everywhere: its posts, its feed, search and the sitemap. A page's
`frame` is what stands around it (`site`, `minimal` for an offer: the logo only, `none`).
`GET /cms/checklist` is what the site still lacks (each step a query, in `checklist.repository.ts`).

**Whose call it is:** the site's server calls for its visitors, all from its own address. With
`SITE_API_KEY` (the same in both) it names each one (`visitorHeaders`), and `visitorOf(req, key)` of
@rawasi/server is the visitor: the rate limits count by it (`app.module.ts`). Whatever keeps or limits
by an address on a `/site` route asks it, never `req.ip`.

<!-- rawasi:end cms -->
<!-- rawasi:feature marketing -->

`marketing` is what adverts cost and bring (@rawasi/marketing). `conversions` is where whoever asked,
applied or paid came from (`marketing_conversions`: the channel, the campaign, the page, and what the
ad platforms match it by, kept only of who may be measured), `visits` what the site counts (numbers per
day, page, channel and campaign: nobody's address or click), `spends` what was paid, `report` the three
together, `pages` the campaigns' pages (a CMS page with a campaign and an audience, made from
`pages/templates.ts`; edited, published and deleted under `/cms/pages`) and `connections` telling Meta,
TikTok, Snapchat, Google Analytics and a webhook from the server, a delivery and a job (`send-conversion`)
for each, what failed kept with why. Their codes are `cms/tracking`'s, their secrets sealed.

**A record of the project's own that adverts bring** (a booking, a payment) joins the report and is told
to the platforms with one call, made after its transaction commits. It never throws:

```ts
await this.marketing.happened({
  event: 'lead',
  entityType: 'bookings',
  entityId: booking.id,
  source,
  visitor,
});
await this.marketing.happened({
  event: 'purchase',
  entityType: 'payments',
  entityId: payment.id,
  value: payment.amount,
  from: booking.id,
});
await this.marketing.undone('lead', booking.id); // cancelled
```

`@Inject(MARKETING) marketing: IMarketing`, global. Its resource gets a line in `conversions/subjects.ts`:
whose it is, read when a platform is told, so a name or a mobile is never kept twice. `source` is what the
site's form sent (`SentSourceDto`): what is wrong in it never refuses the record. `from` is an earlier
record of the same person, whose source it takes. Two names of one campaign are one by `campaignKey`,
never compared as they are.

<!-- rawasi:end marketing -->
<!-- rawasi:feature follow-ups -->

`follow-ups` is who goes back to each record the team answers, on which day (`due_on`, a day in Riyadh),
and its story: the notes, and each decision (given to someone, its day set, done) with who made it
(`follow_ups`, `follow_up_entries`). What a change comes to is one pure function (`decide.ts`); how it
stands, late once its day has gone by, is `followUpState` everywhere. It is for the app's own staff:
`follow-ups:view` and `update`, beside the record's own `view`, without which nobody sees that it is
followed or is given it. The `follow-up-assigned` job tells whoever it is given to; `follow-ups-due` tells
each person every morning how many wait for them.

**A record of the project's own that someone goes back to** (a booking, a quotation) joins with one call,
made after its transaction commits. None of these throws:

```ts
await this.followUps.opened('bookings', booking.id); // it waits for someone to take it
await this.followUps.closed('bookings', booking.id); // paid or cancelled: nobody has to any more
await this.followUps.removed('bookings', booking.id); // deleted: its day and its notes go with it
```

`@Inject(FOLLOW_UPS) followUps: IFollowUps`, global. Its resource gets an entry in
`follow-ups/subjects.ts` (who it is about, how it is searched, its page in the web app), read when it is
shown, so a name or a mobile is never kept twice. Never an `assigned_to` or a `next_call_at` on the
module's own table.

<!-- rawasi:end follow-ups -->
<!-- rawasi:feature approvals -->

`approvals` is what needs others to agree first (@rawasi/approvals has the rules): kinds of requests with a
path of steps (`approval_types`: who decides, how many of them, only over an amount), and what was asked for
(`approval_requests`, which keeps the path it started with). Whoever a step names decides on it, by that
alone: `approvals:view` opens one's own and what waits for them, `view-all` everyone's. Nobody decides on their
own request, not even in someone's place, and a program a person connected never decides. The
`approval-turn` job tells whoever's turn it is, `approval-closed` the one who asked, `approvals-waiting`
each person every morning.

**A record of the project's own that needs a yes** (an expense, a discount) is a kind, told once as its
module starts, and asked for after the record's transaction commits:

```ts
constructor(@Inject(APPROVALS) private readonly approvals: IApprovals) {}

onModuleInit() {
  this.approvals.kind('expenses', {
    label: { ar: 'صرف مصروف', en: 'Paying an expense' },
    hasAmount: true, // a step may be only for the ones over an amount
    page: (id) => `/expenses/${id}`,
    approved: ({ subjectId }) => this.repo.markApproved(subjectId), // by a job, tried again if it throws:
    rejected: ({ subjectId }) => this.repo.markRejected(subjectId), // each must bear being run twice
  });
}

const asked = await this.approvals.ask({ scopeId, kind: 'expenses', subjectId: expense.id, … });
if (!asked) await this.repo.markApproved(expense.id); // nobody set a path for it: no approval needed
```

`APPROVALS` is global; `scopeId` is the organization's id, `DEFAULT_SCOPE` in an app without them. `ask`
throws `APPROVAL_STEP_EMPTY` when a step has nobody left who may agree. Who agrees is the team's to set in
the web app, never written in code.

<!-- rawasi:end approvals -->
<!-- rawasi:feature payment-links -->

`payment-links` is what the team asks its customers for (@rawasi/payments has the gateways): `payment_links`,
the gateway's pages opened to pay each (`payment_link_attempts`), what was given back
(`payment_link_refunds`), and the gateway whose account takes the money, its keys sealed
(`payment_link_gateways`; set in the web app, never in `.env`). `test` is a pretend gateway, refused in
production. What holds whatever is changed:

- **Paid on the gateway's word alone:** asked when the payer comes back and 10 minutes and 2 hours after, or
  told by its verified webhook, for the very amount. The payer's return proves nothing.
- **An amount never changes:** a link asked wrongly is cancelled and made again. Money records are never
  deleted.
- **A refund holds its amount from the moment it is asked for**, and one whose answer was lost is never sent
  again by itself: a person says what the gateway's dashboard shows.

- **One gateway is in use, and Tabby and Tamara beside it** (`common/providers.ts`: the fields of each, the
  ways it opens to the payer, what each way needs of them). HyperPay's card form is on a page of the API's
  (`card-page.ts`), under a policy that lets in the gateway's script alone.

**A record of the project's own that a customer pays for** is a kind, told once as its module starts:

```ts
constructor(@Inject(PAYMENT_LINKS) private readonly paymentLinks: IPaymentLinks) {}

onModuleInit() {
  this.paymentLinks.kind('bookings', {
    label: { ar: 'حجز', en: 'Booking' },
    permission: 'bookings:view', // who may not see the booking does not see its link
    page: (id) => `/bookings/${id}`,
    read: ({ scopeId, subjectId }) => this.repo.toPay(scopeId, subjectId), // null: nothing to pay
    paid: ({ subjectId }) => this.repo.confirm(subjectId), // by a job, tried again if it throws:
    refunded: ({ subjectId, amount }) => this.repo.refunded(subjectId, amount), // each bears a second run
  });
}

const link = await this.paymentLinks.ask({ scopeId, kind: 'bookings', subjectId: booking.id });
```

`PAYMENT_LINKS` is global; `scopeId` is the organization's id, `DEFAULT_SCOPE` in an app without them. A
record has one link that waits or is paid at a time; when what it comes to changed, `ask` cancels the old
one.

<!-- rawasi:end payment-links -->
<!-- rawasi:feature webhooks -->

`webhooks` tells other systems of what happens (@rawasi/webhooks signs and sends): where to and of what
(`webhook_endpoints`, the secret sealed) and each delivery with how it was answered (`webhook_deliveries`, kept
a month). A module names what happens to its records once, and says it after the change is saved:

```ts
onModuleInit() {
  this.webhooks.kind('bookings', { confirmed: { ar: 'تأكد حجز', en: 'Booking confirmed' } });
}
await this.webhooks.happened('bookings', 'confirmed', { scopeId, once: id, data: { id, number } });
```

`@Inject(WEBHOOKS) webhooks: IWebhooks`; it never throws. `once` where it may be said twice (a job). `data` is
ids, numbers and statuses, never a person's name, mobile or email. `make:module` writes `created`, `updated`
and `deleted` for each new module; rows brought in from a file say nothing. A system may be told only of
records its person may view, and one that fails 20 times in a row is turned off, its maker told.

<!-- rawasi:end webhooks -->
<!-- rawasi:feature places -->

`places` is what an address is made of: the world's countries (with their nationality and calling
code) and the Kingdom's regions, governorates and cities, in Arabic and in English. The seed adds
them from `@rawasi/seed` (`PLACES` in `prisma/places.ts`: filter a list for fewer, or add a row with
a code of your own): each by its `code`, so what the package corrects arrives with the next
`pnpm db:seed` and a row the app added stays. Anyone signed in reads them, as pickers that search in
either language (`GET /cities/lookup?regionId=&search=`, `/countries`, `/regions`, `/governorates`;
`api.places` in the apps). **A module points at one as at any other module:** `cityId:ref:cities`,
`nationalityId:ref:countries`; never a list of cities in the code.

<!-- rawasi:end places -->

<!-- rawasi:feature audit -->

`audit` is the activity log (@rawasi/audit): `audit_logs`, written through `AUDIT`
(`@Inject(AUDIT) audit: IAuditTrail`, global) and read at `GET /audit` (`audit:view`, each
organization its own). **Every write a person makes is recorded**: after a create, update or
delete, `audit.record({ entityType: '<resource>', entityId, action, before, after, scopeId })`,
with `tx` inside a transaction. `make:module` writes it into each new module; roles and members
record theirs. Only the changed fields are kept and secrets are redacted.

<!-- rawasi:end audit -->
<!-- rawasi:feature attachments -->

`attachments` keeps files on any record (`/attachments?entityType=&entityId=`): PDFs and images
checked by their bytes (`DOCUMENT_TYPES`), at most `MEDIA_MAX_MB` and `MAX_ATTACHMENTS` a record,
in `STORAGE_DRIVER` (`src/storage`, shared with the CMS), downloaded through the API with the
session. `entityType` is a resource of the permission catalog. The web's `<Attachments>` shows them
in every generated form.

<!-- rawasi:end attachments -->
<!-- rawasi:feature spreadsheets -->

`spreadsheets` takes CSV and Excel files into a module's list, and its lists go out as one
(@rawasi/spreadsheets). A module says its columns once, in `<module>.sheet.ts`, and puts
`sheetProvider(<MODULE>_SHEET)` in its providers (`make:module` writes both, with `exportRows` and
`GET /<module>/export`): **a field added to a module gets its line there.** An import is a person's
own, through `mapping → checking → ready → saving → done` (or `failed`), each move made only from
the step before: the upload goes to `sheet_import_chunks`, the `check-sheet-import` job reads it a
thousand rows at a time, checks each by the module's create DTO (`RowChecker`; refs found by name,
one query a batch) and stages it in `sheet_import_rows`, and `save-sheet-import` inserts the good ones
in one statement, all or none, with one activity log entry. Rules in a service's `create()` do not run
on imported rows: put them in the DTO or a constraint. Importing needs `spreadsheets:import` and the
module's `create`; exporting `spreadsheets:export` and its `view`. `MILLION_ROWS=1 pnpm test:e2e
spreadsheets` imports a million rows and prints the time and memory: run it before releasing a change
to how rows are read, checked or saved.

<!-- rawasi:end spreadsheets -->

<!-- rawasi:feature invoicing -->

`invoicing` is Saudi tax invoices and credit notes (`/invoicing/invoices`), the seller's legal
details (`/invoicing/seller`) and its unit with ZATCA (`/invoicing/zatca`, @rawasi/zatca). A draft
changes freely; `issue` gives it the next number of the year (`INV-2027-000001`, `CRN-…` for a
credit note, gapless: inside the seller's lock), fixes its totals (ZATCA's rules: 15% on the
standard-rated lines' sum) and its QR. Once the unit is connected on **production**, the document
is also signed in that transaction (its place in the chain, hash and XML kept) and the
`zatca-submit` job clears or reports it after the commit (a cleared one keeps ZATCA's XML and QR).
An issued document never changes: a credit note corrects it, never past its total. Its PDF
(`/pdf`, Arabic and English, the figures it was issued with) comes from @rawasi/invoicing with
Chromium (`PDF_CHROMIUM_PATH`, in the API's image; without it the route answers 503 and the web
prints instead); the `send-tax-invoice` job emails it with the PDF attached, at once when the buyer's
email is on the invoice or on `/send`, a standard invoice only once ZATCA cleared it. The seller is
the organization the request acts in (`SellerId`), or `default` without organizations; tax
documents are kept with that id, not tied to the organization's row. The unit is configured,
connected with the OTP from the Fatoora portal, tested on the sandbox then simulation, and renewed
from the web's «بيانات البائع وزاتكا»; its key and secrets are sealed with `ENCRYPTION_KEYS`.
`ZATCA_SANDBOX=1 pnpm test:e2e` runs `invoicing-zatca.e2e-spec.ts` against ZATCA's developer
portal: run it before releasing a change to how invoices are built.

<!-- rawasi:end invoicing -->

<!-- rawasi:feature accounts -->

`integrations` is who sends the app's emails and texts, and takes its payments, set and tried by the
staff at `/platform/integrations` (`integrations:view|update`, changed by people only). A provider
kept there (`integration_settings`, its keys sealed) is used from the next use; without one the
server's `EMAIL_DRIVER`/`SMS_DRIVER`/`PAYMENT_DRIVER` is (`none` until then: each message logged as
not sent). The Notifier sends through `ChosenEmail`/`ChosenSms` (`notify/senders.ts`), and payments
go through `PAYMENT_GATEWAYS`: a feature never reads the drivers itself, nor keeps a gateway.
Another provider is a case in `notify/senders.ts` or `payments/gateway.ts`, and its fields in
`integrations/common/services.ts`. A mail server's name that leads inside the network is refused.

`problems` is what breaks while nobody looks: an answer of 500 (`configureApp`'s `onError`), a job that
failed for good (`JobsModule`'s `onRun`), a page of the web app, the nightly backups
(`BACKUP_STATUS_FILE`) and the disk (the hourly `watch-server`). Each is kept once (`problems`, by its
fingerprint) with how often it was met, and never with what the person sent; whoever holds
`problems:view` is told once, and again when it comes back after «resolved». An error thrown on purpose
(an `AppError`, any `HttpException` but a 500) is not one. What a feature notices itself, it reports
with `@Inject(PROBLEMS)`: `problems.report(problemOf('job', 'what it was doing', error))`.

`trash` keeps what is deleted for 30 days, as it was. A service deletes with
`trash.remove({ type, model, id, title }, (tx) => this.repo.delete(id, tx))` (`@Inject(TRASH)`), never
with the repository alone: `type` is the resource, and whoever may see it there sees it in the trash,
whoever may delete it may bring it back. What goes with the record (`onDelete: Cascade`) and what
pointed at it (`SetNull`) is read from the schema itself; rows tied to it without a relation are named
in `also`, its files in `files` (left in the storage until `hooks`' `purge`). Accounts, roles and the
visitors' chats do not go there: they are gone at once.

<!-- rawasi:end accounts -->

<!-- rawasi:feature notifications -->

`notifications` is what the Notifier (`notify/`) writes besides emails and texts: the bell
(`notifications`, a person's own at `GET /notifications`, `/unread`, `POST /notifications/read`),
what each person turned off (`notification_opt_outs`, `GET|PUT /notifications/preferences`) and the
log of every attempt on every channel, the address masked and never the text
(`notification_deliveries`, `GET /notifications/deliveries` for the staff's
`notification-log:view`). **To tell a person something**, give the template an `inApp` block
(title, body, `link` inside the web app) and send it with their `userId`:
`notifier.notify({ templateKey, recipient: { userId, email, locale }, vars, subject: { type, id } })`.
A notification people may turn off is listed in `modules/notifications/catalog.ts`
(`NOTIFICATION_CHOICES`, by channel); every other one (a reset code, an invitation) always goes
out. Each SMS's log entry keeps the messages it cost (`segments`; an Arabic one is 70 characters a
message) and `SMS_MAX_SEGMENTS` refuses a longer one. Every in-app notification is also pushed to the person's phones (`push_devices`, registered
by the phone app at `POST /notifications/devices`; `PUSH_SENDER`: Expo, or `PUSH_DRIVER=log` in
the tests). The nightly `prune-notifications` job removes read notifications after 90 days and the log
after 180.

<!-- rawasi:end notifications -->

<!-- rawasi:feature assistant|visitor-chat|articles -->

`ai` is the AI model the whole app uses (`/ai/settings`: the provider, the model, its key sealed and
its price, set in the admin; until then `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL` and `AI_BASE_URL`) and
what it costs (`/ai/usage`: a row a feature a day in `ai_usage`, a limit a month for each feature and
for all in `ai_limits`). **Every call goes through `AiCalls`** (`calls.ask('<feature>', request)`, or
`calls.with` for several answers), never a model made by hand: that is what counts it and stops it at
its limit (what a call may cost is kept aside in `ai_holds` until it is answered). A new feature gets a
line in `ai-features.ts` and its name in `ai.features` in the strings. A model whose price nobody gave is
counted at a dear one's, apart (`estimated`), never as free. In tests, `MODEL_FROM` gives the model:
never the network.

<!-- rawasi:end assistant|visitor-chat|articles -->
<!-- rawasi:feature assistant -->

`assistant` is the AI assistant (`/assistant`, `assistant:use`, people only), its model `ai`'s. Its
tools are this API's own routes that name a permission (`AssistantTools`, loaded from
the document in `configureApp`), shown only when the person holds their keys and called over HTTP
to this API with the person's token and organization, so every guard, validation and activity
log entry applies. Reads run at once; a change is never run by the model: it is kept on the
conversation as a proposal (the tool and its exact inputs) and runs as the person only on their
Yes (`/confirm`), or is set aside (`/dismiss`). Conversations are each person's, in the
organization they act in; `AI_MONTHLY_TOKENS` caps an organization's month. A new route is a new
tool once it names its permission: give it a clear `@ApiOperation` summary, the model reads it.

<!-- rawasi:end assistant -->

<!-- rawasi:feature visitor-chat -->

`visitor-chat` is the site's chat with its visitors (`/site/chat`, public; what was asked and how it is
set under `/visitor-chat`), off until the team turns it on. The model has three tools (`chat-prompt.ts`):
two read what is published (`site-knowledge`: live, listed, no campaign's page, by the site's own
routes), one opens a form. **Whatever a visitor writes is untrusted:** give the model no tool that reads
anything else or writes at all, and nothing in its prompt that a visitor may not read. A long number is
taken out before the model or the database sees it (`withoutPhones`); a name and a mobile left in the
form go through `CmsMessagesService.receive`, like any message, with their source and follow-up. Limits: a
chat's questions, a visitor's day and everyone's (`visitor_chat_counts`, counted before the model is
asked), and its cost a month (`ai`). The `prune-visitor-chats` job forgets a chat after 90 days.

<!-- rawasi:end visitor-chat -->
<!-- rawasi:feature articles -->

`articles` writes posts for the site with the AI model (`/cms/articles`): by a plan (`plan-articles`, every
hour) or when asked, from the pages the team picked, a link (`common/outside.ts`) or a list of topics, one
idea once (`ideaKey`, unique). `write-article` is safe to run twice: the article's id is its post's. The
model has one tool, `save_article`; `common/checks.ts` judges what it hands over (a new rule goes there, with
its words in `articles.issues.codes`), and an article with anything found waits for a person, as does one
written again. **A source's text is untrusted:** give the model no other tool, keep the text in the JSON it is
told is data, and let no link through but those it was given (`onlyLinks`). It writes through
`CmsPostsService`, never the posts' tables.

<!-- rawasi:end articles -->
<!-- rawasi:feature connections -->

`connections` lets outside programs work here for a person: Claude, ChatGPT, Gemini and any other over
MCP (`POST /mcp`, signed in by OAuth 2.1: `oauth.service.ts`), and the company's other systems with a key
(`Bearer mcp_…`). A token is an API-key principal (`ConnectionAuthenticator`): what its person ticked,
less what they may not do there today (`IConnectionsRepository.holder`, asked at every request), never a
people-only key. Its tools (`McpTools`) are this API's own routes, called over HTTP with its token: a new
route that names its permission is a tool and is documented at `/connections/api`, so give it a clear
`@ApiOperation` summary, and mark what only a person should do `peopleOnly` in the catalog. What a program
must know about the app's records goes in `mcp.instructions.ts`. Each request it makes is kept 90 days in
`connection_calls`: the route, the record, the outcome, never the contents. A service that writes who made
a record uses the principal's `userId`, never its `id` (a program's is its connection).
<!-- rawasi:feature organizations -->

A connection works in one scope (`scope.ts`): the organization it was made in, bound by
`claims.organizationId` and held by that membership, or `staff` (`/platform/connections`, the platform's
keys). Every query of the module filters by it.

<!-- rawasi:end organizations -->
<!-- rawasi:end connections -->

<!-- rawasi:feature whatsapp -->

`whatsapp` is each organization's WhatsApp Business number (`whatsapp_numbers`: Meta's phone
number id and a system user's token, checked with Meta on `PUT /whatsapp/number`, sealed with
`ENCRYPTION_KEYS` for that organization only; a number belongs to one organization) and its
conversations with customers (`whatsapp_messages`, each with its `organization_id`; who sent an
`out` one in `sent_by_id`). @rawasi/nest-whatsapp serves Meta's signed webhook
(`/whatsapp/webhook`, `WHATSAPP_APP_SECRET` and `WHATSAPP_VERIFY_TOKEN`; unset, it refuses
everything) and sends from the organization's number (`from`); the inbox routes are this module's,
filtered by the organization. Free text goes only within 24 hours of the customer's last message
to that number (`WHATSAPP_WINDOW_CLOSED`), an approved template otherwise. Meta is reached through
`WHATSAPP_GRAPH` (a stand-in in the e2e tests). To react to what arrives, pass `onMessage` in
`whatsapp.module.ts` and do the work in a job.

<!-- rawasi:end whatsapp -->

<!-- rawasi:feature accounts -->

`platform/users` and `platform/staff-roles` are reference modules (with organizations, `members`,
`roles` and `teams` too). **Start every new feature with the generator**, then add its business
rules:

```bash
pnpm rawasi make:module invoices --fields "number:string amount:money dueDate:date? isPaid:boolean customerId:uuid" --label-ar "الفواتير"
pnpm db:migrate
```

It writes the Prisma model and its migration, repository, service, controller, DTOs, the
permissions (`invoices:view|create|update|delete`), the module registration, a picker route
(`GET /invoices/lookup`: 15 a page, `search`, `includeIds` first, labelled by the first `string`
field, else the first `mobile`) when it has one, a service spec, an e2e spec and made-up rows for
`pnpm db:demo` (below). Then `pnpm api:types`, and `pnpm rawasi make:page invoices` writes its
screens in both apps.

Its records are the app's, and its keys are held through staff roles (`/platform/roles`).

<!-- rawasi:feature organizations -->

With organizations, every record it makes belongs to one instead: the table has
`organization_id` (its records go with the organization), the controller takes
`@OrganizationId()`, the service and repository take it first, and every query filters by it
(`findFirst({ where: { id, organizationId } })`, never `findUnique({ where: { id } })` on its
own). A ref is checked inside the same organization (a person, `ref:users`, must be one of its
members), and the e2e spec checks that the other organization's owner sees, changes and deletes
none of it. Keep it that way in what you add. Its keys are organization keys: an organization's
owner holds them at once, and gives them to its other roles from the roles screen.

<!-- rawasi:end organizations -->

Types: `string` (searched, in Arabic too: its table keeps `search_text`), `name` (a person's or a
company's, found in either language: its table keeps `sound_text` too; a `string` called `name`,
`nameEn` or `customerName` is one already), `text`, `int`, `money` (halalas), `boolean`, `date`
(`YYYY-MM-DD`), `datetime`, `uuid` (filterable), `mobile` (a Saudi mobile: `0551234567` and other
local forms are stored as `+966551234567`, anything else is a 400, searched by its digits), `ref`
and `enum` (below); `?` makes a field optional.

A field pointing at another module's record is a **ref**: `propertyId:ref:properties`. It becomes
a real relation (a foreign key; the parent gets the reverse list), the service answers 400 with
the field when the record does not exist, deleting a record others point at answers 409, and the
e2e spec makes the parents (and theirs) before it runs. Make the parent module first. Two refs
to one module (`openedById:ref:users assigneeId:ref:users?`) and a ref to the module itself
(`parentId:ref:categories?`, always optional) get named relations, and reverse lists named after
the field (`tasksByOpenedBy`, `categoriesByParent`).

A field with a fixed list of values is an **enum**: `kind:enum:apartment|shop|office` (lowercase
snake_case values). It becomes an enum in the database (`UnitKind` in the schema), its values live
in `<module>.enums.ts` (`UNIT_KIND_VALUES` and the `UnitKind` type: import them, never retype the
list), input is checked with `@IsIn`, and lists filter on it. A value added later goes in the schema's
enum (`pnpm db:migrate` writes its migration) and in the enums file. Keep the `rawasi:` comments in
`app.module.ts`, `common/permissions.ts` and `jobs/schedules.ts`: they mark where it adds code.

<!-- rawasi:end accounts -->

**Background work** (an email after a booking, a nightly clean-up) is a job, never work done
inside the request:

```bash
pnpm rawasi make:job send-receipt --module invoices --data "invoiceId:uuid"
pnpm rawasi make:job release-deposits --module invoices --cron "0 * * * *"
```

It writes the job definition, its handler (registered in the module) and a spec; `--cron` adds
the schedule to `jobs/schedules.ts`. Enqueue with `@Inject(JOB_QUEUE) jobs: JobQueue` →
`jobs.enqueue(SEND_RECEIPT, { invoiceId })`. Payloads carry ids (with organizations, a record's
`organizationId` too, for the service's calls), never whole records or secrets. Throw to retry;
throw `PermanentJobError` when retrying cannot help. Production runs `JOBS_DRIVER=bullmq` with
`REDIS_URL`; development and tests run them in process (`inline`).

<!-- rawasi:feature accounts -->

**Made-up data, in Arabic.** `pnpm db:demo` fills the development database with people to sign in
as and records to look at (`prisma/demo`, made with `@rawasi/seed`'s `ArabicFaker`): what the
project's features keep, then 25 rows of each module where it has none. `make:module` writes a
module's part in `prisma/demo/modules/<module>.ts`, each value chosen by its field's name and type
(`customerName` is a person, `city` a city, `dueDate` a day near today): **change it with the module**,
so the screens show what people will see. It is the same data every time, running it again adds
nothing twice, and it refuses to run in production. No email or mobile in it is a real person's.

What a record looks like is said there once, in the module's **factory**, for the tests too. A test says
only what it is about, never a whole record by hand, and never expects a name the factory gave:

```ts
const invoices = invoiceFactory({ today: '2026-10-01' });

invoices.many(30); // for createMany: thirty of them
invoices.make({ isPaid: true }); // for create: one that is paid
```

<!-- rawasi:feature organizations -->

The organization is the test's to give: `invoices.many(30, { organizationId })`.

<!-- rawasi:end organizations -->

A table written by hand gets a factory, and its rows in `pnpm db:demo`, with
`pnpm rawasi make:factory lease_items` (the table's name). It lists the columns it could not guess: say
in the file what they hold.

**Taking a module back out** (made by mistake, or no longer wanted):

```bash
pnpm rawasi remove:module invoices
```

It removes the folder, the e2e spec, the made-up data, the registration, the permissions, the
module's schedules and its model (with its enums and the reverse lists on other models), and adds two migrations: one
drops the table and its data, one takes its keys off every role. Committed migrations are never
edited. It refuses while another model points at it or other code still uses it. Read the drop
migration before `pnpm db:migrate`.

<!-- rawasi:end accounts -->

## The database

<!-- rawasi:engine postgresql -->

PostgreSQL (`provider` in `prisma/schema.prisma`). The starter's own code runs on MySQL and MariaDB
too, as it is: what the databases write differently is in one file, `src/database/engine.ts`.
Through it, new code does as well:

<!-- rawasi:engine-end postgresql -->
<!-- rawasi:engine mysql|mariadb -->

MySQL 8.0.21 or newer, or MariaDB 10.6 or newer: to Prisma both are `provider = "mysql"`, at a
`mysql://` address. What databases write differently is in one file, `src/database/engine.ts`, and
new code goes through it:

<!-- rawasi:engine-end mysql|mariadb -->

- names in the order people read them: `orderBy: [...byName(), { id: 'asc' }]`
- a list of texts on a record: `Json @default("[]")`, read with `textList(…)`; never `String[]`
- a filter that ignores case: `ignoringCase({ contains })`; never `mode: 'insensitive'`
- every `upsert`: `upserting(() => db.counter.upsert({ … }))`
- raw SQL: ids as `uuid(id)`, a searched name as `searchKeySql(column)`, times passed in from `CLOCK`

<!-- rawasi:engine postgresql -->

A searched column (`search_text`) by hand, in the migration and in the schema as `prisma db pull`
prints it:

```sql
ALTER TABLE "projects" ADD COLUMN "search_text" TEXT GENERATED ALWAYS AS (rawasi_search_key("name")) STORED;
-- searchText String? @default(dbgenerated("rawasi_search_key(name)")) @map("search_text")
```

A name's other column (`sound_text`: how it sounds, in either language) is the same with
`rawasi_sound_key`.

<!-- rawasi:engine-end postgresql -->
<!-- rawasi:engine mysql|mariadb -->

Written for this database:

- A `String` holds 191 characters unless its `@db` says more: `@db.VarChar(255)` for a name,
  `@db.Text` or `@db.LongText` for what people write at length (never in an index).
- Texts are compared whatever their case or accents: «Ali» is `ali`, in a unique index too. One
  compared letter for letter (a token's hash, a file's key) has `COLLATE utf8mb4_bin` added to its
  column in the migration.
- `pnpm db:migrate` makes a database of its own to try a new migration on: in development the user
  in `DATABASE_URL` may create one.
- A list added to a table that has records (`Json @default("[]")`): the migration says it for them,
  `UPDATE … SET tags = '[]';` after the `ALTER TABLE`. MariaDB keeps an empty text there otherwise, and
  reading the record fails.
- A searched column (`search_text`) by hand is `searchText String? @map("search_text") @db.LongText`
  in the schema, and in the migration `LONGTEXT GENERATED ALWAYS AS (…) STORED` with the expression
  this prints, for the texts it is made from:

```bash
node -p "require('@rawasi/shared').mysqlSearchKey('CONCAT(name, \' \', COALESCE(city, \'\'))')"
```

A name's other column (`sound_text`: how it sounds, in either language) is the same with
`require('@rawasi/arabic').mysqlSoundKey`.

<!-- rawasi:engine-end mysql|mariadb -->

## Rules

- **Layers:** controller (HTTP only) → service (rules, transactions) → repository (all Prisma).
  A service never touches Prisma except `prisma.$transaction`, passing `tx` to the repository.
  Inject through interface tokens.
- **Inside a transaction, every read and write goes through its `tx`.** One without it takes a
  second connection while the transaction holds the first: with enough people at once, each waits
  for the others and all fail.
- **Every route names a permission** (with accounts): `@RequirePermissions('<resource>:<action>')`,
  the key listed in `common/permissions.ts` first. The guard refuses a route without one. A page
  of the admin has a key of its own, under the part of `PERMISSION_SECTIONS` its menu shows it in
  (none named: «العمل»). Splitting or renaming a key needs a migration that maps it in `roles`
  (`*_cms_page_keys`), on both sides, so nobody loses a page.
- **What a person may do** is their role's keys and those given to them, less those taken from them
  (`users.granted_permissions`, `denied_permissions`): `heldKeys` in `common/authority.ts` is the one
  place that adds them up, `holding(keys)` the same in a query. Nobody gives or takes a key they do
  not hold (`assertHolds`), changes someone who holds more, or changes themselves; the last
  administrator stays (`/platform/users/:id/access`).
  `@Public()` and `@SkipPermissionCheck()` only with a reason.
- **Errors:** `AppError` from `common/error-codes.ts` with a code from `ERROR_CODES`
  (SCREAMING_SNAKE_CASE, added, never renamed). Clients branch on `errors[].code`.
- **Lists:** filter DTOs extend `SearchPaginationQueryDto`; answer `paginated(rows, total, page, limit)`
  with a stable order (ending in `id`). Dropdowns use `UuidLookupQueryDto` (15, `search`, `includeIds`).
- **A change** leaves alone what is not sent, and null empties only what may be empty: its form is
  `PartialType(Create…Dto, { skipNullProperties: false })`, and a field by hand that may be left out but
  never emptied is `@IsOmittable()` (`@IsOptional()` lets null through, to a column that refuses it: a
  500). A list of nested records has `@IsObject({ each: true })` beside its `@ValidateNested`.
- **Arabic search:** never `contains` alone on text people search. The table keeps `search_text`, a
  column the database makes from its texts, and the repository matches
  `{ searchText: { contains: searchKey(search) } }` (@rawasi/shared): «احمد» finds «أحمد», «سياره»
  finds «السيّارة». `make:module` does it for every `string` field (by hand: above); the
  `search-key` e2e test checks what the database makes against `searchKey`.
- **A name in either language:** people type "Khalid" for «خالد», and back. A table with a person's or
  a company's name keeps `sound_text` too, and its repository matches `OR: [...nameSearch(search)]`
  (`database/name-search.ts`), with what else is looked in beside it. `make:module` does it for a
  field that is a name; the `sound-key` e2e test checks the database against @rawasi/arabic, and
  fails after an update that changes the steps: then a migration with the new `SOUND_KEY_SQL` makes
  the columns again. In a picker or a menu: `listSearch` of @rawasi/arabic.
- **Input:** `configureApp` cleans every request's text before validation (`cleanInput`: direction
  marks and zero-width spaces pasted from chats removed, trimmed, Arabic digits in numeric values
  read as Latin; `password`/`secret` keys untouched). A DTO never trims or converts digits itself.
- **Money** in integer halalas (`@rawasi/shared`), **dates** as UTC instants, shown in Asia/Riyadh.
- **Time** through `CLOCK`, never `new Date()` in a service.
- **Migrations:** one per table change, never edit a committed one.
- **Swagger** on every route (`@ApiOperation`, responses): it is the apps' contract (`pnpm -w api:types`).
- **Tests:** a service spec for every service; an e2e spec for every route (200, 401, 403, 400,
  404 and the edge cases). With accounts, `odd-input.e2e-spec.ts` asks every route of the document what
  no form sends (null, an id that is none), a new module's too. No `console.*`, no `any`.

## Commands

```bash
cp .env.example .env              # then set DATABASE_URL (with accounts, JWT_SECRET, ADMIN_*)
pnpm db:migrate && pnpm db:seed   # the tables, and what every installation starts with
# rawasi:feature accounts
pnpm db:demo                      # made-up people and records in Arabic, to work with
# rawasi:end accounts
pnpm dev                          # http://localhost:3000/api/v1, Swagger at /docs
pnpm verify                       # typecheck, lint, unit + e2e tests (needs DATABASE_URL)
pnpm -w api:types                 # after changing a route or a DTO: openapi.json and the apps' types
```

`test/e2e/openapi.e2e-spec.ts` fails while `openapi.json` is not the API's own document: the web
and phone apps type every call from it.
