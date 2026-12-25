---
'@rawasi/shared': minor
'@rawasi/nest-common': minor
'@rawasi/notify': patch
'@rawasi/make': patch
'create-rawasi': patch
---

A request no longer fails on what a database cannot keep, or on what no form sends: it is cleaned, or refused with a 400 that names the field.

- `cleanText` takes out U+0000 and half an emoji: PostgreSQL refuses the one in any text and Prisma the other, so a visitor who asked for `/%00` was answered with a 500. `cutText` cuts a text to fit a column or a log without leaving half an emoji at its end, and the delivery log, the conversations' titles and the files' names use it.
- `cleanInput` answers a body nested more than a hundred levels deep with a 400 instead of running out of stack, and a list's `page` past what a database counts to is refused.
- `@IsOmittable()`: a field that may be left out, never null. `@IsOptional()` lets null through, and a change then met a column that cannot be empty. `UuidLookupQueryDto` is a picker's query whose `includeIds` are uuids.
- The generated modules refuse null for what a record must have, and an id that is none in their pickers. In a module made before, write `PartialType(CreateInvoiceDto, { skipNullProperties: false })` in its update DTO, and `UuidLookupQueryDto` in its controller's `lookup`.
- New projects have a test that asks every route of the API's document such questions, those of the modules added later too.
