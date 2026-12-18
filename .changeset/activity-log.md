---
'create-rawasi': minor
'@rawasi/make': minor
---

The activity log, a feature of the starter (`audit`, chosen in the wizard, or `pnpm rawasi add
audit`): an `audit_logs` table, `AUDIT` for the services (@rawasi/audit's recorder: changed fields
only, secrets redacted, inside the change's transaction), `GET /audit` (by record, kind, person and
action; each organization its own; `audit:view`) and the web app's «سجل النشاطات» page. Roles and
members record their changes. `make:module` writes the recording into every new module of a
project that has it (create, update, delete), with its spec.
