---
'create-rawasi': minor
'@rawasi/make': minor
---

What is deleted can come back, for 30 days.

- **The trash** (`modules/trash`, `@Inject(TRASH)`): pages, posts, categories, files, redirects, shared sections, forms, messages, ad spend, attachments, teams and draft invoices are kept as they were when deleted, with what was deleted with them and what pointed at them. `/platform/trash` holds the app's own and `/trash` each organization's; both are in the settings.
- **Who**: `platform-trash:view|update` and `trash:view|update`, besides the record's own keys: its `view` to see it there, its `delete` to bring it back or delete it for good. A record whose name or address was taken since answers `TRASH_TAKEN`, and one whose parent is gone too `TRASH_PARENT_GONE`.
- A file stays in the storage until its record is gone for good.
- `make:module` deletes through the trash in a project that has it.
