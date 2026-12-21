# apps/web — CLAUDE.md

The web app: React 19, Vite, React Router (data router, a chunk per page), TanStack Query,
react-hook-form + zod, Tailwind 4, i18next with Arabic only. The root `CLAUDE.md` covers the
monorepo; this file covers the web app. Commands run in `apps/web`.

```
src/
├── api/          # client.ts (the session in localStorage, the shared client), keys.ts (query keys)
├── app/          # router.tsx (every route), queryClient.ts
├── components/   # UI: Button, Field/Input, Panel, Dialog/ConfirmDialog, Combobox, Filters, …
├── features/<area>/  # one folder per screen, with its forms and its *.test.tsx
├── layout/       # the frame: AppShell, Sidebar, links.ts (the menu's pages), CommandMenu (⌘K), actions.ts
├── lib/          # errors.ts (messages in the person's language), theme.ts, preference.ts (this browser's)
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
  list, its filter and paging, the form, delete, a test); the page is then yours to change. Keep
  the `rawasi:` marker comments: the generator adds its lines above them.
- **Calls** go through `api` with their `keys`; screens never call `fetch`. One call per view:
  when a screen needs more, the API's response grows (list rows carry their figures), never a call
  per row.
- **Lists** keep page, search and filters in the address (`useListState`) and ask the API to
  filter; entity pickers use `Combobox` on a `/lookup` route (15, `search`, `includeIds`).
- **Forms:** react-hook-form + zod; the API's field errors (`fieldError`) show under their field.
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
- **Tests:** component tests beside the code (`*.test.tsx`, Vitest + Testing Library); with
  accounts, the administrator's journey in `e2e/` against the real API (CI runs it on the built
  app).

<!-- rawasi:feature accounts -->

**Permissions:** `useCan()` hides what the API would refuse; the API still decides. What the
person may do is their staff role's keys (`permissionsIn`, in `RequireAuth`, the route in front of
the shell). The app's own pages (and what `make:page` writes) sit at the top of the menu; the
staff's (`/platform/users`, `/platform/roles`) in the group «إدارة التطبيق». `/sign-up` shows only while the
API takes sign-ups (`GET /auth/sign-up`).

<!-- rawasi:end accounts -->
<!-- rawasi:feature organizations -->

**Organizations:** the session acts in one organization (`session.organizationId`, remembered in
the browser), and the shared client sends it with every request (`x-organization-id`); a person's
keys there join their staff role's (`permissionsIn`). Someone in more than one switches in the
menu (`OrganizationSwitcher`): `useSwitchOrganization()` clears every query, so a page never shows
one organization's data in another. The organization's pages (`members`, `teams`, `roles`,
`organization`) are in the groups «الفريق» and «الإعدادات», and `/platform/organizations` with the
staff's.

<!-- rawasi:end organizations -->

<!-- rawasi:feature spreadsheets -->

**Excel and CSV:** `components/sheets`: `<ExportButton>` (the list with the filters it shows) and
`<ImportButton resource="invoices">` (the file, its columns, the review, saving), in every generated
page. The API does the work in the background; the dialog asks how it stands every second.

<!-- rawasi:end spreadsheets -->

<!-- rawasi:feature cms -->

**The site's content** is `features/cms`: the page builder (`builder/`: the parts' list,
the site in a frame, a form for the chosen part), the post editor, what both keep of an entry
(`entries/useEntry`: the draft, its steps back, its save), the identity (`look/`), search (`seo/`),
categories, media (library and picker, films with their still), menus, settings, messages, redirects.
**A section's form is drawn from its description** (`GET /cms/sections`): a new section type needs
only its words in `cms.sections` (types, fields, options), never a form. **The preview is the site**
(`StudioFrame`, the site's `/studio`): it is sent the draft and answers with what was clicked and
typed. **A page that needs the whole screen** (the builder, the identity) is a route with `handle: { focus: true }`:
the shell folds its menu to icons and drops its bar. **The admin wears the identity** (`brand.ts`): the colour replaces the tokens' variables, so
every colour in a class stays a token.

**Editors** (a page, a post, the settings, a menu) read their data once and keep what is typed in
their own state; a background refetch never replaces it. A save sends `version`; a conflict offers
to open it again.

<!-- rawasi:end cms -->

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
