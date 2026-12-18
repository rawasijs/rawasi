# @rawasi/nest-organizations

## 0.25.0

### Patch Changes

- @rawasi/nest-auth@0.25.0
  - @rawasi/nest-common@0.25.0
  - @rawasi/shared@0.25.0

## 0.24.0

### Patch Changes

- @rawasi/nest-auth@0.24.0
  - @rawasi/nest-common@0.24.0
  - @rawasi/shared@0.24.0

## 0.23.0

### Patch Changes

- @rawasi/nest-auth@0.23.0
  - @rawasi/nest-common@0.23.0
  - @rawasi/shared@0.23.0

## 0.22.0

### Patch Changes

- @rawasi/nest-auth@0.22.0
  - @rawasi/nest-common@0.22.0
  - @rawasi/shared@0.22.0

## 0.21.0

### Patch Changes

- @rawasi/nest-auth@0.21.0
  - @rawasi/nest-common@0.21.0
  - @rawasi/shared@0.21.0

## 0.20.0

### Patch Changes

- @rawasi/nest-auth@0.20.0
  - @rawasi/nest-common@0.20.0
  - @rawasi/shared@0.20.0

## 0.19.0

### Minor Changes

- b5ebdd1: New package `@rawasi/nest-organizations`: organizations for a NestJS app. Its
  `OrganizationAccessChecker` (provided as `ACCESS_CHECKER` by `OrganizationAccessModule`) makes every
  route that names an organization key act in the organization sent in `x-organization-id`: the
  caller's role there gives its keys (an owner every one), their platform role's keys count in every
  organization (the people who run the app), platform keys come only from the platform role, and an
  API key bound to an organization never holds more than its maker does there. It answers
  `ORGANIZATION_REQUIRED`, `ORGANIZATION_NOT_MEMBER`, `ORGANIZATION_SUSPENDED` and
  `ORGANIZATION_NOT_FOUND`. `@ActiveOrganization()`, `@OrganizationId()`, `organizationOf(request)`
  and `currentOrganization()` give the organization to routes and services. The owner rules in one
  place: `checkNewMember`, `checkRoleChange` (an owner may step down while another remains),
  `checkRemoval`, `checkLeave`, `checkMemberLimit`, `cleanRoleKeys`, `checkGrantable` (nobody gives what they do not hold), `checkRoleDeletable`, and
  `defaultOrganizationRoles` (owners, a manager, a default member). `documentOrganizationHeader` adds
  the header to the OpenAPI document as a security scheme. The `OrganizationResolver` port, with its
  tables (`organizations`, `organization_roles`, `memberships`) in the Prisma and TypeORM templates.
  
  `@rawasi/shared`: a catalog resource may mark actions as `platform` (held only by the app's own
  staff); `platformKeys(catalog)` and `organizationKeys(catalog)` split them.

### Patch Changes

- Updated dependencies [b5ebdd1]
- Updated dependencies [2d5849a]
  - @rawasi/shared@0.19.0
  - @rawasi/nest-common@0.19.0
  - @rawasi/nest-auth@0.19.0
