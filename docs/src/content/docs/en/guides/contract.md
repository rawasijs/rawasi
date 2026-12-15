---
title: The contract
description: One shape for errors, lists, money, permissions and dates, in every project built on Rawasi.
---

Every package and every project built on Rawasi keeps to this contract, so what you write against
it once works everywhere.

## Errors

Every error from the API has the same shape, built by one filter (`AllExceptionsFilter`):

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "Validation failed",
  "errors": [{ "code": "VALIDATION_ERROR", "field": "amount", "message": "..." }],
  "timestamp": "2026-12-15T09:30:00.000Z",
  "path": "/api/v1/invoices",
  "requestId": "4f6c…"
}
```

- Codes are `SCREAMING_SNAKE_CASE`, added and never renamed. Apps act on `errors[].code`, never on
  the message text.
- The message is in the request's language (`Accept-Language`): Arabic or English.
- A project adds its own codes to `BASE_ERROR_CODES` from `@rawasi/shared`.

## Lists

```json
{ "data": [], "meta": { "total": 134, "page": 1, "limit": 20, "totalPages": 7 } }
```

`page` starts at 1; `limit` is 20 by default and 100 at most. Pickers (`/lookup`) give 15 a page,
with `search`, and `includeIds` adds the chosen values even when they are not on the first page.

## Money

Integers in halalas, VAT-inclusive at 15%. Never a float in a calculation:

```ts
import { formatMoney, toHalalas, vatOf } from '@rawasi/shared';

toHalalas('149.50'); // 14950
vatOf(11500); // 1500: the 15% inside an inclusive total
formatMoney(14950, 'ar'); // "149.50 ر.س."
```

## Permissions

Keys are `resource:action`, lowercase: `invoices:view`, `invoices:create`. Every route declares its
permission, and one that doesn't is refused:

```ts
@Get()
@RequirePermissions('invoices:view')
list(@Query() query: ListInvoicesDto) {
  return this.invoices.list(query);
}
```

In the apps, `useCan()` hides what the API would refuse; the API still decides.

## Dates

- Instants are in UTC (`2026-12-15T09:30:00Z`), and people read them in Asia/Riyadh.
- Civil dates (a due date, a birthday) are `YYYY-MM-DD`, without a time.
- The Gregorian calendar and Latin digits, in Arabic too; Hijri is there for display.
