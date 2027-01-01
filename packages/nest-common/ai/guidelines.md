The NestJS pipeline every API shares.

- `setupApp(app, { prefix, corsOrigins, trustProxyHops, cleanInput: true })` in the one place
  main.ts and the e2e tests share: request ids, security headers, strict validation with field
  errors, the error filter. Never configure these per module. `cleanInput` cleans every string of
  the body, query and params before validation (`cleanText`, then `latinNumeric`): a DTO never
  needs its own trim or digit conversion; keys like `password` and `secret` are left as typed.
- **Errors only through `AppError`** (`appErrorFor<ErrorCode>()` types it to the project's codes):
  `AppError.of(status, code, message, { field, meta })`, `.notFound`, `.conflict`, `.forbidden`.
  `AllExceptionsFilter` builds the one body: `{ statusCode, error, message, errors: [{ code, field?,
message, meta? }], timestamp, path, requestId }`. Never throw Nest's exceptions with ad-hoc bodies.
- **List DTOs** extend `PaginationQueryDto`, `SearchPaginationQueryDto` or `UuidLookupQueryDto` (a
  picker's; `LookupQueryDto` where what is picked is not a uuid: a code, a name); answers are documented
  with `@ApiPaginatedResponse(Dto)`.
- **Validation:** `@IsSaudiMobile()` (normalizes to `+966…`), `@IsPhone()` (any country's too: what the
  public writes in a form), `@IsSaudiId()`, `@IsSaudiIban()`.
- **Null is not «left out».** `@IsOptional()` lets null through, to a column that may not take it. A field
  that may be left out but never emptied is `@IsOmittable()`; a change's form is
  `PartialType(CreateDto, { skipNullProperties: false })`. A list of nested records has
  `@IsObject({ each: true })` beside its `@ValidateNested({ each: true })`, which takes `[[]]` for one.
- **Settings:** `createEnvValidator(Env)`: every setting declared and checked at start; features
  read the validated `Env`, never `process.env`.
- `buildOpenApi(app)` is the apps' contract; `IdempotencyInterceptor` for a payment-like POST;
  `RedisThrottlerStorage` behind several instances (`fallback`: what counts while Redis is down); `currentContext()`/`currentActor()` for who and
  which request, outside the request.
