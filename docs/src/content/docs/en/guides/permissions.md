---
title: Permissions
description: A key for every page of the admin, a role for every person, then permissions given to one person or taken from them.
---

What a person may do is three things, added up by the API on every request:

1. **Their role**: keys shared by everyone who holds it.
2. **What was given to them**: keys of their own, besides the role's.
3. **What was taken from them**: keys they do not hold whatever the role gives.

The app's administrator (`isAdmin`) may do everything, what is added later too.

## Changing them in the admin

Open the person, then «خصّص صلاحياته». The page starts from their role; a press gives or takes a
permission, and beside it are how many they end up with and which pages their menu shows. It counts
from the next request, with no signing in again.

| Who                               | Where                                       | Route                            |
| --------------------------------- | ------------------------------------------- | -------------------------------- |
| The app's accounts and staff role | «الإعدادات», then «الحسابات»                | `PUT /platform/users/:id/access` |
| A member of an organization       | «الأشخاص» (in a project with organizations) | `PUT /members/:id/access`        |

## The rules

- Nobody gives or takes a permission they do not hold (`PERMISSION_NOT_YOURS`; in an organization
  `ORGANIZATION_KEYS_NOT_HELD`), outright or through a role.
- Nobody changes someone who may do more than they do, their password included (`USER_ABOVE_YOU`).
- Nobody changes their own permissions.
- One administrator who can sign in always stays (`LAST_ADMIN`), and one owner in each organization.
- What is taken from an account is taken from its staff role; its role inside an organization is for
  that organization's people.

Every change is written in the activity log (in a project that has it).

## A key for a new page

Add the resource to `PERMISSION_CATALOG` in `apps/api/src/common/permissions.ts`, then name the key on
the route (`@RequirePermissions`) and on the page's link (`apps/web/src/layout/links.ts`). The role
editor shows it under the part `PERMISSION_SECTIONS` puts it in, and under «العمل» when none does.
`make:module` adds its module's keys itself.

To split a key in two, write a migration that gives every role holding the old one both, so nobody
loses a page. The project has an example: the `cms_page_keys` migration.
