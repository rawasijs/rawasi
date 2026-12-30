---
title: Claude, ChatGPT, Gemini and your other systems
description: Outside programs work in the app as a person, within what that person allowed, over MCP or with an API key.
---

A project made with connected programs (the `connections` feature, which needs accounts: on by
default, or added later with `pnpm rawasi add connections`) has a «ربط البرامج» page under
«الإعدادات». From it a person lets Claude, ChatGPT, Gemini or any program that speaks
[MCP](https://modelcontextprotocol.io) work in the app, and makes an API key for another system of
the company's.

This is not `pnpm rawasi mcp`, which helps an AI tool write the project's code
([AI coding tools](/rawasi/en/guides/ai-tools/)).

## What a program may do

- **It acts as one person:** whoever connected it, and only within what they ticked: read only, read
  and write, everything that can be given, or picked one by one.
- **Never past that person today:** a permission they lose is lost to their programs on the next
  request. An account that is stopped, or a member who leaves the organization, stops them at once,
  and coming back does not bring them back.
- **Never what only a person may do:** the `peopleOnly` keys of `common/permissions.ts` (accounts,
  roles, publishing the site, connecting programs) are not offered, and the API refuses them.
- **Its tools are the API's own routes:** each route that names its permission is a tool, a new
  module's too, with its validation, its rate limits and its line in the activity log («سارة عبر
  Claude»). Routes that answer with a file are not tools.

**With organizations**, a connection belongs to the organization it was made in and acts there only,
with the keys the person holds as its member. What an app's own staff hold (the site's content, the
accounts) is connected from «برامج فريق التشغيل» (`/platform/connections`), and works in no
organization. A person in several organizations picks one on the page that asks for their yes.

## Connecting Claude

1. Open Claude's settings, then **Connectors**.
2. **Add custom connector**, and paste the address from «اربط برنامجًا»:
   `https://<your app>/api/v1/mcp`.
3. Press **Connect**. The app opens a page: who asks, where the answer goes, and what to allow.

**Claude Code:**

```bash
claude mcp add --scope user --transport http my-app https://app.example.com/api/v1/mcp
```

then `/mcp` inside it to sign in.

## Connecting ChatGPT

1. ChatGPT's settings, **Apps & Connectors**, **Advanced settings**: turn **Developer mode** on.
2. **Create**: a name, the same address, and **OAuth**.
3. **Connect**, and allow what you want. Some ChatGPT plans let programs read only.

## Connecting Gemini

**Gemini CLI:**

```bash
gemini mcp add --scope user --transport http my-app https://app.example.com/api/v1/mcp
```

then `/mcp auth my-app` inside it.

**Gemini Enterprise** asks its administrator for a client id and a secret: choose it in «اربط
برنامجًا», make them (the secret shows once), and copy them with the address into a **Custom MCP
Server** data source in Google Cloud.

Cursor, VS Code and the rest have their steps on the same page. A program that opens no sign-in page
takes a key instead.

## An API key for another system

1. «مفتاح جديد»: a name, how long it works (90 days unless you say), and what it may do. The key
   shows once: only its hash is kept.
2. Keep it on that system's server, and send it with every request:

   ```bash
   curl "https://app.example.com/api/v1/teams?limit=5" \
     -H "Authorization: Bearer mcp_…"
   ```

   It works in its own organization: no `x-organization-id` is needed.

3. «API لأنظمتك» documents every route a key may open, from the API's own OpenAPI document: what it
   takes, the permission it needs, and an example to copy. The same downloads as an OpenAPI file for
   Postman and code generators.

Lists are paged, and errors are told by `errors[].code` ([The contract](/rawasi/en/guides/contract/)).

## What each program did

«سجل الطلبات» shows every request of the last 90 days: the route, the record's id, whether it went
through and when; never what was sent or answered. `tidy-connections` removes the older ones every
night.

## Stopping one

«أوقف البرنامج» on its page: its next request is refused. Someone else's program may be stopped or
narrowed by whoever holds `connections:delete` or `connections:update`; only the person it acts for
can let it do more. **Changing a password does not stop a person's programs:** after a stolen
session, look at this page too.

## Settings

Programs connect at the web app's domain, whose `/api` and `/.well-known/oauth-*` go to the API
(`deploy/Caddyfile` does both). When the API is on a domain of its own:

```bash
# apps/api/.env
API_URL=https://api.example.com
```

Behind a proxy of your own, send `/.well-known/oauth-*` to the API beside `/api`; the public site
passes them on too when it is the one at the domain's root. Programs that run on the internet (Claude,
ChatGPT) reach the app once it is published, not on `localhost`.

## How the sign-in is kept safe

- OAuth 2.1 with discovery, dynamic registration and PKCE (S256). An address to go back to is matched
  letter for letter (a program on the person's computer may change its port); `https`, the computer
  itself, a scheme with a dot in it, or one listed in `modules/connections/redirect-uris.ts`.
- A code works once, for two minutes. Brought twice, it ends the connection it became. So does a
  refresh token that comes back after it was spent.
- A program's token works for an hour and is refreshed for 90 days; tokens, codes and secrets are kept
  as hashes and never logged.
- The page that asks for a yes refuses to open inside another site.
- An app that asks to connect and nobody lets in is forgotten after a week.

## Permissions

| Key                      | Opens                                                              |
| ------------------------ | ------------------------------------------------------------------ |
| `connections:view`       | the programs, what each did, and the API's documentation           |
| `connections:create`     | connecting one, and making a key                                   |
| `connections:update`     | its name, and what it may do                                       |
| `connections:delete`     | stopping one                                                       |
| `platform-connections:*` | the same for the staff's programs, in a project with organizations |

All of them are for people only. An organization's owners hold `connections:*` at once; give them to
its other roles from «الأدوار».

## Routes

```text
POST   /api/v1/mcp                      the MCP server (a program's token)
GET    /api/v1/connections              the programs (search); /lookup for a picker
POST   /api/v1/connections              { name, permissions, days? }: a key, shown once
GET    /api/v1/connections/:id
PATCH  /api/v1/connections/:id          { name?, permissions? }
DELETE /api/v1/connections/:id          stop it
GET    /api/v1/connections/info         the address, and what I may give
GET    /api/v1/connections/calls        what they asked for (connectionId, changes)
GET    /api/v1/connections/api          the routes a key may open; /openapi.json as a file
POST   /api/v1/connections/clients      { name, redirectUri }: a client id and secret
POST   /api/v1/connections/authorize    my yes to the app that asks
GET    /api/v1/oauth/request            which app asks
POST   /api/v1/oauth/register|token|revoke   the app's own, in OAuth's shapes
```

The staff's are the same under `/api/v1/platform/connections`.

## For your own modules

Nothing to write: a route with `@RequirePermissions` and a clear `@ApiOperation` summary is a tool
and is documented. Two things to keep in mind:

- Mark an action only a person should take `peopleOnly` in `common/permissions.ts`.
- What a program must know about your records (what a status means, what to ask before) goes in
  `modules/connections/mcp.instructions.ts`: every program reads it first.
