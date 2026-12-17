---
'create-rawasi': minor
'@rawasi/make': minor
---

Organizations are a feature too: a project can start with accounts only.

- `create-rawasi` lists `organizations` beside `billing` and `cms` (`--features accounts,organizations,billing,cms`). Without it the project has accounts, sessions, two-step sign-in and staff roles: what a person may do is their staff role's keys (or everything for an administrator), every account is under `/platform/users`, and there are no organizations, members, invitations, teams, organization roles or `x-organization-id`. `--features accounts` is accounts only.
- A feature can need another: `billing` needs `organizations` (who pays is an organization). The CLI keeps the needed feature and says so; `--features billing` alone is refused with what to keep.
- A block can name several features (`rawasi:feature organizations|cms`): it stays while either is kept.
- Leaving a feature out also cuts the properties and the security scheme it adds to `openapi.json` and the generated types, and the schemas only it used.
- `make:module` in a project without organizations writes the app's own module: no `organization_id`, and its keys are given through staff roles. `make:page` picks people from `/platform/users` when the project has no `/members`.
