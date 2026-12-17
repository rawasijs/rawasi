# @rawasi/nest-organizations

Organizations for a NestJS app built on [`@rawasi/nest-auth`](../nest-auth): every request acts in
one organization, the roles of its members give the organization's permissions, and the people
who run the app keep theirs across all of them. The owner rules (always one owner, only owners
touch owners, nobody changes their own role, the plan's member limit) live here once.

```bash
pnpm add @rawasi/nest-organizations
```

## Two kinds of keys

The permission catalog says which keys are the **platform's**: held only by the app's own staff
(their role on the user), never by a role inside an organization. Everything else is an
**organization key**, held through a role in each organization.

```ts
// common/permissions.ts
export const PERMISSION_CATALOG: readonly PermissionResource[] = [
  { resource: 'invoices', label: { ar: 'الفواتير', en: 'Invoices' }, actions: CRUD_ACTIONS },
  {
    resource: 'subscriptions',
    label: { ar: 'الاشتراك', en: 'Subscription' },
    actions: ['view', 'update', 'manage'],
    platform: ['manage'], // everyone's subscriptions: for the people who run the app
  },
  {
    resource: 'cms-pages',
    label: { ar: 'صفحات الموقع', en: 'Site pages' },
    actions: CRUD_ACTIONS,
    platform: CRUD_ACTIONS,
  },
];
export const ORGANIZATION_KEYS = organizationKeys(PERMISSION_CATALOG); // @rawasi/shared
```

## Set it up

```ts
// app.module.ts, beside the module that registers AuthenticationGuard and PermissionsGuard
OrganizationAccessModule.forRootAsync({
  inject: [PrismaService],
  useFactory: (prisma: PrismaService) => ({
    organizationKeys: ORGANIZATION_KEYS,
    resolver: new PrismaOrganizationResolver(prisma), // templates/prisma or templates/typeorm
  }),
}),
```

It provides `ACCESS_CHECKER` for the whole app, so `PermissionsGuard` checks every route through
it:

| The route names     | The caller holds a key through                                                        | Needs `x-organization-id`  |
| ------------------- | ------------------------------------------------------------------------------------- | -------------------------- |
| an organization key | their role in that organization, or their platform role (which counts in all of them) | yes                        |
| only platform keys  | their platform role                                                                   | no (the header is ignored) |

- An **owner** holds every organization key there, so a new feature reaches the owners at once.
- A **platform admin** (`principal.isAdmin`) holds everything, in any organization.
- Someone whose platform role holds organization keys (support staff) acts in any organization with
  them, as no member (`roleId: null`). A role inside an organization never gives a platform key.
- An **API key** acts in the organization its `claims.organizationId` names (or the header's), and
  holds a key it was given only while its maker's membership there holds it too.
- A suspended organization (`active: false`) keeps its members out; the app's staff still reach it.

Name organization keys or platform keys on a route, not both: a route with an organization key
always needs the organization.

| Code                      | Status | When                                                               |
| ------------------------- | ------ | ------------------------------------------------------------------ |
| `ORGANIZATION_REQUIRED`   | 400    | No `x-organization-id` on a route that acts in one                 |
| `ORGANIZATION_NOT_MEMBER` | 403    | Not a member there, or no such organization: the app picks another |
| `ORGANIZATION_SUSPENDED`  | 403    | A member of a suspended organization                               |
| `ORGANIZATION_NOT_FOUND`  | 404    | No such organization, told only to the app's staff                 |

## In a route

```ts
@Get()
@RequirePermissions('invoices:view')
list(@OrganizationId() organizationId: string, @Query() q: FilterInvoiceDto) {
  return this.invoices.list(organizationId, q); // every query filters by it
}

@Patch(':id')
@RequirePermissions('members:update')
change(@ActiveOrganization() org: OrganizationContext, @CurrentPrincipal() me: Principal) {
  // org: { id, roleId (null for the app's staff), isOwner, permissions }
}
```

`organizationOf(request)` gives the same outside a route parameter (subscriptions per
organization: `subscriberOf: (_user, request) => organizationOf(request).id`), and
`currentOrganization()` reads it from the request context (an audit entry, a log line).

## The rules

Call them in the services that change members and roles; each throws the coded error.

| Function                                                         | Refuses                                                                                                               |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `checkNewMember({ actor, toOwner, isMember })`                   | someone already a member (`ORGANIZATION_ALREADY_MEMBER`); an owner brought in by a non-owner                          |
| `checkRoleChange({ actor, member, toOwner, owners })`            | changing one's own role (an owner may step down while another remains); owners touched by a non-owner; the last owner |
| `checkRemoval({ actor, member, owners })`                        | removing oneself (leave instead); an owner by a non-owner; the last owner                                             |
| `checkLeave({ member, owners })`                                 | the last owner leaving                                                                                                |
| `checkMemberLimit(count, limit)`                                 | past the plan's limit (`meta.limit`)                                                                                  |
| `cleanRoleKeys(keys, organizationKeys)`                          | unknown or platform keys on a role (`meta.keys`); returns them in catalog order                                       |
| `checkRoleChangeable(role)`, `checkRoleDeletable(role, members)` | the owners' role; the default role; a role members hold                                                               |

`actor.isOperator` marks one of the app's staff acting there (`roleId === null`), who may act on
owners. `memberPermissions(member, organizationKeys)` is what a member holds;
`defaultOrganizationRoles(organizationKeys)` the roles a new organization starts with (the owners;
a manager with every key there is today; a member with the `view` keys, the default for
invitations), named in Arabic or English (`ORGANIZATION_ROLE_NAMES`).

## OpenAPI

```ts
documentOrganizationHeader(document, ORGANIZATION_KEYS);
```

Adds the header as a security scheme the routes acting in an organization need beside the token:
Swagger UI asks for it once, with the token, and tools reading the document (MCP) send it.

## Tables

`templates/prisma` and `templates/typeorm` have the tables (`organizations`,
`organization_roles`, `memberships`) and the resolver, with `create` for a new organization, its
roles and its first owner in one transaction.
