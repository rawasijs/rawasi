---
'create-rawasi': minor
'@rawasi/make': minor
---

Claude, ChatGPT, Gemini and a company's other systems work in the app, each as the person who let it in: a new optional feature, `connections` (needs `accounts`), on in a new project and added to one with `pnpm rawasi add connections`.

- **An MCP server** at `/api/v1/mcp` over the API's own routes: any route that names its permission is a tool, a generated module's too. Programs sign in by OAuth 2.1 (discovery, dynamic registration, PKCE, rotating tokens), and a page asks the person what to allow: read only, read and write, everything that can be given, or one by one.
- **API keys** for other systems, shown once, with a page that documents every route a key opens and the same as an OpenAPI file.
- **Never past the person:** a program does what they ticked and may still do today, never a people-only permission. Stopping the account, or leaving the organization, stops it at once. With organizations a program works in the one it was made in; the staff's have `/platform/connections`.
- **What each program asked for** (the route, the record, the outcome; never the contents) is kept 90 days, and the activity log names the program beside the person (`via`). Filtering the log by a person shows what their programs did too.
- New keys: `connections:*` and `platform-connections:*`, for people only. An organization's owners hold theirs at once.

**In a project you host behind a proxy of your own,** send `/.well-known/oauth-*` to the API beside `/api` (`deploy/Caddyfile` does). `API_URL` is the address programs connect to when the API is on a domain of its own; empty, it is the web app's.

The guide: «Claude, ChatGPT, Gemini and your other systems».
