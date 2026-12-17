---
'@rawasi/make': minor
---

`make:module` keeps a module's records per organization in a project with organizations (the
starter from this version): the table gets `organization_id` (cascading with its organization) and
an index on it with `created_at`, the controller takes `@OrganizationId()`, the service and
repository take it first, and every query filters by it, so another organization's record is never
listed, read, changed or deleted. A ref is checked inside the same organization (a person,
`ref:users`, among its members), the e2e spec acts in the test organization and tries each route
and one ref from the other organization, and the organization's reverse list is added. Fields
named `organizationId` or `organization`, and refs to organizations, are refused. A project made
before organizations gets its modules as before. `remove:module` takes the module's keys off every
organization's roles too.
