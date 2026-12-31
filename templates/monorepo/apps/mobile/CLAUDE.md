# apps/mobile — CLAUDE.md

The phone app (iOS and Android): the same account, data and words as the web app, laid out for a
phone. The root `CLAUDE.md` covers the monorepo; this file covers the phone app. Commands run in
`apps/mobile`.

## Stack

- Expo SDK 58, React Native 0.88, React 19.3, TypeScript strict; Expo Router (files in `src/app`)
- Zustand slices for what screens show; with accounts, the session lives in `@starter/api-client`
  (one home)
- `StyleSheet` with values from `@starter/tokens` through `src/theme`; IBM Plex Sans Arabic and
  Readex Pro via `expo-font`; icons are the shared `ICON_PATHS` drawn with `react-native-svg`
- i18next with the Arabic copy of `@starter/strings`; right to left everywhere (`forcesRTL`; in
  the web preview, the root view's `dir` in `app/_layout.tsx`)
- The API through `@starter/api-client` (`@rawasi/http` underneath), at `API_URL`
  (`src/services/api/client.ts`)
- Tests: jest-expo + React Native Testing Library 14 (its `render`, events and `act` are async)

## Architecture

```
src/app/<screen>.tsx → src/hooks/use<Feature>Data.ts → src/store/slices/<feature>.slice.ts
  → src/services/api (the shared createApi: one function per route) → @rawasi/http (fetch)
```

- **Screens** hold JSX, styles and UI-only state, and call one `use<Feature>Data` hook. No API
  call, no business rule. Nothing but routes goes in `src/app` (Expo Router makes every file a
  route): components in `src/components/{common,features/<domain>}`, tests beside the hooks.
- **Hooks** load, refresh and change data, navigate, and return what the screen shows. Lists use
  `usePagedList` (first page, more near the end, pull to refresh, reload when stale).
- **One record's screen** (with approvals, payment links or the CMS) reads and changes it through
  `useOpenRecord`: read again each time it is seen, one action at a time.
- **Slices** hold state and setters that take values (`createPagedSlice` for the API's lists).
  After a change, `src/store/changes.ts` marks what it touches stale (`<feature>Changed()`): those
  screens reload when next seen. With accounts, `useCan()` reads the person's staff role's keys.
- **Services** are `@starter/api-client`, shared with the web: a route is added there once, typed
  by `@starter/api-types`. `src/services/api/client.ts` is the only place that makes the client.
- **An API module's screens:** `pnpm rawasi make:page <resource>` writes `src/app/<resource>/`
  (the list and the form), their hooks, the slice (with `<resource>Changed()`), a test and a link
  under «المزيد», from `apps/api/openapi.json`; they are then yours to change. Keep the `rawasi:`
  marker comments: the generator adds its lines above them.

<!-- rawasi:feature organizations -->

**Organizations:** the session acts in one (`session.organizationId`, kept in the keychain), and
the shared client sends it with every request; `useCan()` reads the keys of the person's role
there too. A change to the people calls `membersChanged()`; moving to another organization
(«المزيد») calls `organizationChanged()`: every paged list, a generated module's too, starts again there.

<!-- rawasi:end organizations -->

<!-- rawasi:feature notifications -->

**Pushes** (with notifications): `src/services/push.ts` asks once signed in, sends Expo's token to
the API and forgets it on signing out; a tap opens `appRouteOf(link)` (the notification's web link
read as a phone screen: add a case when a notification points somewhere new). They need an EAS
project (`eas init` writes `extra.eas.projectId`); without one, or on a simulator, nothing is asked.

<!-- rawasi:end notifications -->

## Rules

- **Shared, never copied:** formatting, statuses and list filters from `@starter/shared`; every
  word from `@starter/strings` (phone-only words under `mobile.*`); colours and icons from
  `@starter/tokens`. If the web app has the same logic, it moves to a package.
- **The API decides:** what is allowed comes from it; `useCan()` only hides what it would refuse.
  Lists page through the API (20 at a time); pickers use `/lookup` (15, with search) in
  `LookupPicker`; nothing is fetched whole and filtered here.
- **RTL:** logical sides only (`start`/`end`, `marginStart`, `paddingEnd`); icons already point
  the RTL way (`forward` points left). A line that may be Latin only (a name, an email, a role) in
  a column gets `<Text start>`, so it sits at the start like the rest.
- **Secrets:** a token (with accounts, the refresh token) is kept in the keychain/keystore
  (`expo-secure-store`), an access token in memory only. Nothing personal in logs.
- **Text sizes and fonts** only through `<Text>` (variants, weights; a custom font has one family
  per weight; its lines hold the dots under «ي», which a phone cuts at a tighter one). No raw colour,
  size, line height or font in a screen.

## Commands

```bash
pnpm dev                 # Expo dev server (scan with Expo Go or a development build)
pnpm verify              # typecheck, lint, tests, and the Android + iOS bundles
pnpm build:web           # a web build of the app (dist/web), to look at screens in a browser
```

Where the phone reaches the API (`apiAddress`): in development, unset, the computer running Expo
at the address the phone loaded the app from (on the same Wi-Fi, never localhost), port 3000; for a
store build, `EXPO_PUBLIC_API_URL` (see `.env.example`). The web build calls the API from another origin:
start the API with `CORS_ORIGINS` set to the page's address. Before the first store build, set
`expo.name`, `ios.bundleIdentifier` and `android.package` in `app.json` (they never change after).

## Verifying UI changes

Typecheck and tests cannot see layout. Look at it: on a simulator or a phone (`pnpm dev`), or in
the web build at a phone's size (390 × 844). Say plainly which you did.
