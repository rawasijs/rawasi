# apps/web — CLAUDE.md

The web app: React 19, Vite, React Router (data router, a chunk per page), TanStack Query,
react-hook-form + zod, Tailwind 4, i18next with Arabic only. The root `CLAUDE.md` covers the
monorepo; this file covers the web app. Commands run in `apps/web`.

```
src/
├── api/          # client.ts (the session in localStorage, the shared client), keys.ts (query keys)
├── app/          # router.tsx (every route), queryClient.ts
├── components/   # UI: Button, Field/Input, SaveBar, Dialog/ConfirmDialog, Combobox, Filters, …
├── features/<area>/  # one folder per screen, with its forms and its *.test.tsx
├── layout/       # the frame: AppShell, Sidebar, links.ts (the menu's pages), settings.ts (the settings page's), CommandMenu (⌘K), actions.ts
├── lib/          # errors.ts (messages in the person's language), loadPage.ts, theme.ts, preference.ts (this browser's)
├── i18n/         # i18next with the copy from @starter/strings
└── styles/       # index.css: Tailwind with the colours from @starter/tokens (theme.css, dark.css)
e2e/              # admin.spec.ts (Playwright, against the real API)
```

- **From the packages, not copied:** types from `@starter/api-types`, calls through `api` (the
  shared `@starter/api-client`, made in `api/client.ts`), helpers from `@starter/shared`, words
  from `@starter/strings`, colours and icons from `@starter/tokens`. Something the phone needs too
  goes in a package, not here.
- **A new page:** `features/<area>/<Area>Page.tsx`, its route in `app/router.tsx`, its link in
  `layout/links.ts` with the permission that opens it (in `LINKS` at the top, or in a group), its words in `@starter/strings`. For an
  API module, `pnpm rawasi make:page <resource>` writes all of it from `apps/api/openapi.json` (the
  list, its filters and paging, each record's page, delete, a test); the pages are then yours to
  change. Keep the `rawasi:` marker comments: the generator adds its lines above them.
- **A page that fails** is replaced by `PageError` inside the shell (`AppError` around everything
  else), both set in `app/router.tsx`. A chunk that did not arrive (`loadPage`) first loads the app
  again by itself, once: after a release, an open tab still asks for the old files.
- **Calls** go through `api` with their `keys`; screens never call `fetch`. One call per view:
  when a screen needs more, the API's response grows (list rows carry their figures), never a call
  per row. After a change, `invalidateQueries` the keys it touches: an answer asked for before it is
  never taken (`AppQueryClient`).
- **Lists** keep page, search and filters in the address (`useListState`) and ask the API to
  filter.
- **A dropdown of data** is a `Combobox` on a `/lookup` route: fifteen at a time, searched by the API
  (`search`, `includeIds`), more as it is scrolled; `none` is its first row where a value may be none.
  `Select` is only for the few fixed values of the code itself (a status, a language). The same list
  with no box around it (in a dialog) is `SearchList`. Where a value may also be a new one (a tag, a
  campaign's name), `create` offers what was typed as the last row: one box, never a picker beside a
  text field.
- **Tables on a phone:** a table with `className="t records"` turns its rows into cards, each cell
  saying its part with `data-phone` (`label` with `data-label`, `actions`, `hide`).
- **Saving** a page is `SaveBar`: in sight while something is unsaved, at Ctrl S too, and leaving the
  page asks first. One bar a page. Whether something changed is `sameData(typed, saved)` (`lib/same`),
  never two `JSON.stringify`: the database gives a JSON column's keys in an order of its own. Where the
  address's search says what is open here (the page picked in «الظهور في البحث»), `wholeAddress` asks
  before that changes too.
- **Forms:** react-hook-form + zod; the API's field errors (`fieldError`) show under their field.
- **Two languages:** Arabic, and English for whoever chooses it on their device (`lib/language.ts`; the page
  loads again in it). A word goes in `ar.ts` and `en.ts` of `@starter/strings` (TypeScript and
  `i18n/words.test.ts` say what is missing); dates, amounts and names go through `@starter/shared`, whose
  `LOCALE` is the page's; `COMMA`, `THEN` and `quoted` for what stands between words. Never a word, a comma or an
  arrow of one language in a component, nor `left`/`right` in a class (`start`/`end`).
- **Text** is a key in `@starter/strings`; an API error is shown by its `errors[].code`
  (`errors.<CODE>`), never by its message text. Dates through the `@starter/shared` formatters.
- **The home page** (`features/home`): cards in `BLOCKS` (a feature's card lives in its own folder),
  what waits for the person in `useAttention`, counts in `useFigures`; the person's order and what
  they hid stay in the browser (`arrange`).
- **Light and dark:** every colour is a token, and each has a dark value. Words on a brand or danger
  fill are `text-on-brand`/`text-on-danger`, never `text-white`; the menu's ground is `nav`.
  `pnpm brand '#0f766e'` (at the root) writes all of them from the project's colour.
- **Dragging** a list into order: `SortableList` (pointer, finger and keyboard).
- **RTL:** logical classes only (`ms-`, `pe-`, `start-`, `text-start`); no raw colours (tokens).
- **Arabic lines** (`@starter/tokens/lines.css`): a line that may not fit is `truncate` (a few lines:
  `line-clamp-2`), never `overflow-hidden` by hand, which cuts the dots under «ي». A title's size comes
  with its line, `leading-title` where the size is one of its own, never `leading-tight`: its tails
  touch the letters under them.
- **Tests:** component tests beside the code (`*.test.tsx`, Vitest + Testing Library); with
  accounts, the administrator's journey in `e2e/` against the real API (CI runs it on the built
  app).

<!-- rawasi:feature accounts -->

**A list of records** is a `RecordsPage` (`components/records`): described, not drawn (its columns, its
filters: `tiles`, the states with how many are in each, above the search; `tabs`, `select`, `lookup`,
with the choices most made beside it as `quick`; `published`; a tab the API takes when nothing is said is
its `usual`); the search, paging, the publish switch, the order and Excel come with it. Rows of different
kinds each say their own page (`to` as a function). **A record opens on
a page of its own, the whole width of it:** `/roles/new` and `/roles/:id` (`records()` in
`app/router.tsx`), never a side pane or a dialog. `OpenRecord` reads
it and `RecordPage` draws it: `useRecord` holds the form (its check, its save, what the API refused),
`FormSection` and `fields.tsx` its fields, `AboutCard` and `AsideCard` what stands beside them, and what
happened with it since (its notes, what was decided) is its `story`, read last. A field picked inside
another (a region's cities) is a `LookupField` with `within` and `locked`: its value goes when the other
changes. What may be done with a record besides deleting it (suspend, resend) is a button
on its page, not in the row. A page that keeps its values itself gives `RecordPage` a `PageForm`. What
else a delete touches is said before it: `remove.note` (what leads here), `remove.stopped` (why it
cannot be), and `also` names the queries that change with it. **The way back** is to the list as it was
left (its search and page). A page opened from another that is not its list (a campaign's, to its
builder) is linked with `state={useFromPage(label)}`, and goes back there instead. **What one press in a
row does** can be taken back: `toast(message, undo)` offers «تراجع» for a few seconds, rather than asking
before each. **Ways to reach someone** (WhatsApp, a call, an email) are `ContactLinks`.

**Permissions:** `useCan()` hides what the API would refuse; the API still decides. What the
person may do is their staff role's keys and their own (`permissionsIn`, in `RequireAuth`, the route
in front of the shell). A person's own are set at `<their page>/permissions` (`AccessRecord`, in
`features/roles`), and every choice of permissions is `PermissionPicker`. The menu (`layout/links.ts`) is for what is used every day: what comes in and is answered
at the top (with what `make:page` writes; `permission` is one key, or any of several), then the
groups. Whatever is set once in a while is a card on «الإعدادات» (`/settings`, listed in
`layout/settings.ts`): the accounts, the staff's roles, who sends the emails and texts, the log; such a page leads back there
(`useBackToSettings`). `/sign-up` shows only while the API takes sign-ups (`GET /auth/sign-up`).

<!-- rawasi:end accounts -->
<!-- rawasi:feature organizations -->

**Organizations:** the session acts in one organization (`session.organizationId`, remembered in
the browser), and the shared client sends it with every request (`x-organization-id`); a person's
keys there join their staff role's (`permissionsIn`). Someone in more than one switches in the
menu (`OrganizationSwitcher`): `useSwitchOrganization()` clears every query, so a page never shows
one organization's data in another. Its people (`members`, `teams`, `roles`) are the group «الفريق»,
its own details (`/organization`) a card on «الإعدادات», and every organization
(`/platform/organizations`) is in «إدارة التطبيق», for the staff.

<!-- rawasi:end organizations -->

<!-- rawasi:feature spreadsheets -->

**Excel and CSV:** `components/sheets`: `<ExportButton>` (the list with the filters it shows) and
`<ImportButton resource="invoices">` (the file, its columns, the review, saving), in every generated
page. The API does the work in the background; the dialog asks how it stands every second.

<!-- rawasi:end spreadsheets -->

<!-- rawasi:feature cms -->

**The site's content** is `features/cms` (what goes out when is `calendar/`): the page builder (`builder/`: the parts' list,
the site in a frame, a form for the chosen part), the post editor, what both keep of an entry
(`entries/useEntry`: the draft, its steps back, its save), the identity (`look/`), search (`seo/`),
measuring and the visitor's consent (`tracking/`),
categories, media (library and picker, films with their still), menus, settings, options (the site's
ready pages, its buttons, the closed sign), the site's own words (`words/`: every one of `siteAr` and `siteEn`
but `SITE_WORDS_ELSEWHERE`, those with a place of their own), shared sections (`shared-sections/`: `useShown` is a body as
the frame draws it, what it only names put in), forms (`forms/`: `Question` is one while it is changed), messages, redirects and the addresses asked for in vain that become one, and what the site still lacks
(`home/ChecklistCard`, on the home page).
**A section's form is drawn from its description** (`GET /cms/sections`): a new section type needs
only its words in `cms.sections` (types, fields, options), never a form; a record it names is picked
from a list of `PICKS` (`PickField`). **The preview is the site**
(`StudioFrame`, the site's `/studio`): it is sent the draft and answers with what was clicked and
typed. **A page that needs the whole screen** (the builder, the identity) is a route with `handle: { focus: true }`:
the shell folds its menu to icons and drops its bar. Both are a `Workbench` (`builder/`): one pane of
tools, the site in all the room left, and «عرض كامل» for the whole window; on a phone, one at a time.
**A link is picked, never typed:** `LinkField` (its dialog offers the site's pages by name, a part of
this page, WhatsApp, a call, an email, another address), inside `<LinksOf locale targets>`, which knows
the pages the API sent with the record (`links`) so that nothing is asked per link. It says when
visitors would find nothing there. **What leads to a page** is `LeadsHere`, in the dialog that hides or
deletes it. Texts in both languages are `WordsFields`. **The admin wears the identity** (`brand.ts`): the colour replaces the tokens' variables, so
every colour in a class stays a token.

**Editors** (a page, a post, the settings, a menu) read their data once and keep what is typed in
their own state; a background refetch never replaces it. A save sends `version`; a conflict offers
to open it again.

<!-- rawasi:end cms -->
<!-- rawasi:feature marketing -->

**Marketing** is `features/marketing`: the results (`report/`), the campaigns' pages (`pages/`: made from
a template, edited in the CMS's builder), what was spent (`spends/`) and the ad platforms
(`connections/`). What a figure is called and how it is written are in one place, `report/measures.ts`
(`aboutOf`, `figureOf`): a new one is a line there, never a second way to write it. The days a page tells of are
`usePeriod`'s, kept in the address, with the one `PeriodBar` above all it changes. A campaign is picked by
name with `CampaignField`, a new one typed in it. Where a message came from is `SourceCard`. A chart has
one measure, one axis and its table (`DaysCard`); what changed is said with what it was, not by a colour
alone.

<!-- rawasi:end marketing -->
<!-- rawasi:feature follow-ups -->

**Follow-ups** are `features/follow-ups`: the list (`/follow-ups`), and for the page of any record that is
followed, `FollowUpCard` in its `aside` (who goes back to it and when, each choice saved as it is made)
and `FollowUpStory` as its `story` (the notes, what was decided); `FollowUpCell` in a list whose rows
carry `followUp`. What a kind of record is called, its icon and its list are a line in `kinds.ts`.

<!-- rawasi:end follow-ups -->
<!-- rawasi:feature webhooks -->

**Webhooks** are `features/webhooks`: the systems told (`/webhooks`, a setting), each with its address, its
events and a try, and what each was sent (`/webhooks/:id/deliveries`). The events come from the API: a new
kind needs no screen here.

<!-- rawasi:end webhooks -->
<!-- rawasi:feature approvals -->

**Approvals** are `features/approvals`: the requests (`/approvals`), each with its path and who said what,
the kinds and their steps (`/approvals/types`, a setting), and who decides in one's place
(`/approvals/delegation`). A module's record that asked for one needs no screen here: its request opens its page.

<!-- rawasi:end approvals -->
<!-- rawasi:feature payment-links -->

**Payment links** are `features/payment-links`: the links (`/payment-links`), each with sending it, how it was
paid and its refunds; the gateway (`/payment-links/settings`); and `PayPage`, the payer's own page
(`/pay/:token`), outside the frame and the sign-in. On the page of any record people pay for,
`<PaymentCard record={{ subjectType: 'bookings', subjectId }} />` shows its link or makes one.

<!-- rawasi:end payment-links -->

<!-- rawasi:feature connections -->

**Connected programs** are `features/connections`: those that work here, a page for each, how to connect
one (`ConnectPage`: a program's steps are a line in it), the API's documentation and what they asked for;
`kinds.ts` says whose they are. `/connect` (`ConsentPage`, outside the shell) is where a program sends the
person for their yes: it never opens inside a frame. How far one may go is `access.ts`: a module's keys
fall into its levels by their actions; one whose records are people's own words is named in `PERSONAL`.

<!-- rawasi:end connections -->

## Commands

```bash
pnpm dev        # http://localhost:5173, /api sent to the API (API_ORIGIN, default :3000)
pnpm verify     # typecheck, lint, component tests, build
# rawasi:feature accounts
pnpm e2e        # the browser journey, against the running API (ADMIN_EMAIL, ADMIN_PASSWORD)
# rawasi:end accounts
```

`pnpm build` writes static files to `dist`: serve them with `/api` sent to the API on the same
origin (or set `VITE_API_URL`, see `.env.example`), and every other path answered with
`index.html`. The access token is kept in memory only; the refresh token (spent on each use) in
the browser's storage, so a reload keeps the session; when the API cannot be reached, the session is
kept and the page offers to try again (`resumeSession`).

The built page loads and calls only what `content-policy.ts` names (a Content-Security-Policy; not in
`pnpm dev`): a font, a script or an API from another address is added there, or it is refused in
production alone.

The app may stand under a path of the site's own domain (`example.com/admin`): built with
`VITE_BASE=/admin/` (`APP_PATH` in `deploy/.env` does it), its files and its router start there. So
links go through the router and are written from `/`, a file of `public/` is read from
`import.meta.env.BASE_URL`, and no address of the app is made from `window.location.origin`.
