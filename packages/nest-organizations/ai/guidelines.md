Each customer an organization; each request acts in one.

- A route naming an **organization key** acts in the organization sent in `x-organization-id`:
  the `OrganizationAccessChecker` checks the person's role there on every request. Take its id with
  `@OrganizationId()` (or the whole context with `@ActiveOrganization()`; `organizationOf(request)`,
  `currentOrganization()` outside a controller).
- **Every query of such a route filters by it:** `findFirst({ where: { id, organizationId } })`,
  never `findUnique({ where: { id } })` alone. A reference (a member, a parent record) is checked
  inside the same organization. An e2e test checks another organization's owner sees, changes and
  deletes none of it.
- Platform keys (the catalog's `platform`) belong to the app's own staff only; a staff role's
  organization keys count in every organization (support).
- The owners' rules come from the package: `checkNewMember`, `checkRoleChange`, `checkRemoval`,
  `checkLeave`, `checkMemberLimit`, `checkGrantable` (nobody gives a key they do not hold),
  `cleanRoleKeys`, `checkRoleDeletable`. Use them; never re-implement them.
- Errors: `ORGANIZATION_REQUIRED`, `ORGANIZATION_NOT_MEMBER`, `ORGANIZATION_SUSPENDED`,
  `ORGANIZATION_NOT_FOUND` (`ORGANIZATION_ERROR_CODES`).
