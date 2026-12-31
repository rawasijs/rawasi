# @rawasi/nest-common

Error filter, validation errors, pagination DTOs, `setupApp`, OpenAPI, request ids/context, health, idempotency, rate limit storage, logging, `@IsSaudiMobile`, `@IsPhone`, `@IsSaudiId`, `@IsSaudiIban`.

```bash
pnpm add @rawasi/nest-common
```

```ts
// main.ts (and the e2e harness, so tests run the same pipeline)
// cleanInput: every request's text cleaned before validation (direction marks and zero-width spaces
// pasted from chats removed, trimmed, «١٢٣» in a numeric value read as 123); passwords untouched
setupApp(app, {
  prefix: 'api/v1',
  corsOrigins: config.corsOrigins,
  cleanInput: true,
  // Optional: every answer of 500 and above, with its route, to keep it and tell someone.
  onError: (error, { method, route, requestId }) => problems.keep(error, method, route, requestId),
});
SwaggerModule.setup('docs', app, buildOpenApi(app, { title: 'Acme API' }));

// services
throw AppError.conflict(ERROR_CODES.ALREADY_EXISTS, 'Email is taken', 'email');

// list endpoints
@Get() @ApiPaginatedResponse(TaskDto)
list(@Query() q: SearchPaginationQueryDto) { … return paginated(rows, total, q.page, q.limit); }
```

Every error becomes `{ statusCode, error, message, errors: [{ code, field?, message, meta? }], timestamp, path, requestId }`,
in Arabic for an Arabic `Accept-Language`. An `AppError` keeps its own code at any status (a 502
`PAYMENT_PROVIDER_DOWN` stays that code); only unexpected errors become `INTERNAL_ERROR`. Also: `LookupQueryDto` (15 + `includeIds`; `UuidLookupQueryDto`
where the ids are uuids), `@IsOmittable()` (a field that may be left out, never null: `@IsOptional()` lets null through),
`createEnvValidator`, `createHealthController({ checks })`, `IdempotencyInterceptor` +
`RedisIdempotencyStore`, `RedisThrottlerStorage`, `currentContext()`/`currentActor()`,
`pinoHttpOptions()`, `ListQuery<FilterDto>` (what a service's `list()` takes: a job can pass a
plain object), and `@IsSaudiMobile()` (any local form in, `+966551234567` out; anything else
is a field error with the rule `isSaudiMobile`), `@IsPhone()` (the same, and any other country's
number that has its code, `+971501234567`: for what the public writes; rule `isPhone`), `@IsSaudiId()` (a national ID or Iqama number,
or `@IsSaudiId('resident')` for an Iqama only: ten Latin digits out, the check digit checked,
rule `isSaudiId`) and `@IsSaudiIban()` (`SA0380000000608010167519` out, mod 97 checked, rule
`isSaudiIban`).

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
