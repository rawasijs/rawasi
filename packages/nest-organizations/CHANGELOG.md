# @rawasi/nest-organizations

## 0.38.0

### Patch Changes

- Updated dependencies [77b14f8]
  - @rawasi/nest-common@0.38.0
  - @rawasi/nest-auth@0.38.0
  - @rawasi/shared@0.38.0

## 0.37.0

### Patch Changes

- @rawasi/nest-auth@0.37.0
  - @rawasi/nest-common@0.37.0
  - @rawasi/shared@0.37.0

## 0.36.0

### Patch Changes

- Updated dependencies [3030723]
  - @rawasi/nest-common@0.36.0
  - @rawasi/nest-auth@0.36.0
  - @rawasi/shared@0.36.0

## 0.35.0

### Patch Changes

- Updated dependencies [dbb53c5]
- Updated dependencies [ea0e800]
  - @rawasi/shared@0.35.0
  - @rawasi/nest-common@0.35.0
  - @rawasi/nest-auth@0.35.0

## 0.34.0

### Patch Changes

- Updated dependencies [73f426c]
  - @rawasi/shared@0.34.0
  - @rawasi/nest-auth@0.34.0
  - @rawasi/nest-common@0.34.0

## 0.33.0

### Patch Changes

- Updated dependencies [3ded8b3]
- Updated dependencies [3ded8b3]
  - @rawasi/shared@0.33.0
  - @rawasi/nest-auth@0.33.0
  - @rawasi/nest-common@0.33.0

## 0.32.1

### Patch Changes

- @rawasi/nest-auth@0.32.1
  - @rawasi/nest-common@0.32.1
  - @rawasi/shared@0.32.1

## 0.32.0

### Patch Changes

- Updated dependencies [3955517]
  - @rawasi/nest-auth@0.32.0
  - @rawasi/nest-common@0.32.0
  - @rawasi/shared@0.32.0

## 0.31.0

### Patch Changes

- Updated dependencies [b407afd]
  - @rawasi/shared@0.31.0
  - @rawasi/nest-auth@0.31.0
  - @rawasi/nest-common@0.31.0

## 0.30.0

### Patch Changes

- Updated dependencies [85167cc]
  - @rawasi/shared@0.30.0
  - @rawasi/nest-auth@0.30.0
  - @rawasi/nest-common@0.30.0

## 0.29.0

### Patch Changes

- Updated dependencies [ad5c23e]
- Updated dependencies [1e4c12c]
  - @rawasi/shared@0.29.0
  - @rawasi/nest-common@0.29.0
  - @rawasi/nest-auth@0.29.0

## 0.28.0

### Patch Changes

- @rawasi/nest-auth@0.28.0
  - @rawasi/nest-common@0.28.0
  - @rawasi/shared@0.28.0

## 0.27.0

### Patch Changes

- @rawasi/nest-auth@0.27.0
  - @rawasi/nest-common@0.27.0
  - @rawasi/shared@0.27.0

## 0.26.0

### Patch Changes

- 30ad3f9: `rawasi ai:install` / `ai:update [--check]`: what AI coding tools read in a project, each in its
  own format (Claude Code: a marked block in CLAUDE.md and skills in `.claude/skills` for the
  features the project has; AGENTS.md beside each CLAUDE.md; Cursor's `.cursor/rules`; Copilot's
  instructions), from the project's CLAUDE.md files and the guidelines of the @rawasi packages
  installed, at their versions. What the project wrote itself is never touched. create-rawasi asks
  which tools (`--ai`) and writes them once installed; the starter has `pnpm ai:update`.
  
  Each package now ships `ai/guidelines.md`: how it is meant to be used, for an AI coding tool.
- Updated dependencies [30ad3f9]
  - @rawasi/shared@0.26.0
  - @rawasi/nest-common@0.26.0
  - @rawasi/nest-auth@0.26.0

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
