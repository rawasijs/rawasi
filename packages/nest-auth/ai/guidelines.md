Who calls a route, and may they.

- **Every route names its permission:** `@RequirePermissions('invoices:create')` (all of them) or
  `@RequireAnyPermission(...)`, the key listed in the project's permission catalog first. The
  `PermissionsGuard` fails closed: a route naming none is refused. `@Public()` and
  `@SkipPermissionCheck()` (a person's own account: their sessions, their notifications) only with
  a reason written beside them.
- `@CurrentPrincipal() me: Principal`: `me.userId` is the person (for an API key, its maker).
- **People-only keys** (`PEOPLE_ONLY_PERMISSIONS`) are never granted to an API key.
- `@RequirePermissions` also writes `x-permissions` into the OpenAPI document: that is how a route
  becomes an MCP or assistant tool. A route without it is never one.
- Refresh tokens rotate (`RefreshTokens`: a reused one ends its family, after
  `overlapSeconds`: a page loaded again mid-refresh sends the spent one honestly); sign-in codes go through
  `OtpChallenges` (the code reaches the sender only, never a log).
- Tests: `routesWithoutPermission(app)` should be empty.
