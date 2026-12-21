# @rawasi/nest-auth

Permission decorators and guards, JWT or API key, refresh rotation, OTP codes, route audit.

```bash
pnpm add @rawasi/nest-auth
```

```ts
// app.module.ts
providers: [
  { provide: ACCESS_TOKEN_VERIFIER, useClass: JwtVerifier },        // yours: JWT → Principal
  { provide: API_KEY_AUTHENTICATOR, useClass: ApiKeysAuthenticator },
  { provide: PEOPLE_ONLY_PERMISSIONS, useValue: peopleOnlyKeys(CATALOG) },
  { provide: APP_GUARD, useClass: AuthenticationGuard },
  { provide: APP_GUARD, useClass: PermissionsGuard },
]

@Get() @RequirePermissions('tasks:view') list() {}
@Get('me') @SkipPermissionCheck() me(@CurrentPrincipal() p: Principal) {}
@Get('health') @Public() health() {}
```

A route that names no permission is refused (and `routesWithoutPermission(app)` finds it in a
test). Also: `RefreshTokens` (rotation, reuse revokes the family,
`overlapSeconds` for a browser that missed its answer), `OtpChallenges` (hashed,
single use, limited), `ungrantablePermissions` / `effectiveKeyPermissions` for API keys.

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
