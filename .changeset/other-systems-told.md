---
'create-rawasi': minor
'@rawasi/make': minor
'@rawasi/webhooks': patch
---

Webhooks: your other systems told of what happens, a new optional feature of the starter (`webhooks`; add it with `pnpm rawasi add webhooks`).

- **In the settings,** the team writes a system's address and picks what it is told of. Each delivery is signed, tried again for 15 hours, and kept a month with how it was answered. A system that fails 20 times in a row is turned off, and whoever added it is told.
- **What there is to be told of:** payment links paid and refunded, approvals decided, invoices issued, and every generated module's records: `make:module` writes it into new ones. A module of your own joins with `WEBHOOKS`' `kind` and `happened`. Ids and statuses go out, never a person's name, mobile or email.
- `@rawasi/webhooks` ships its guidelines for AI coding tools, and `rawasi ai:install` writes a `rawasi-webhook` skill.
