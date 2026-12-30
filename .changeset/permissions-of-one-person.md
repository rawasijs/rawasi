---
'create-rawasi': minor
---

Permissions for one person, and a key for every page of the admin.

- **One person's own permissions:** on top of the role, keys are given to one person or taken from them, for an account of the app (`PUT /platform/users/:id/access`) and for a member of an organization (`PUT /members/:id/access`), each with its page in the web app. It counts from the next request.
- **Who may change whom:** nobody gives or takes a permission they do not hold, changes someone who may do more than they do (their password included), or removes the last administrator (`PERMISSION_NOT_YOURS`, `USER_ABOVE_YOU`, `LAST_ADMIN`). **This is stricter than before:** staff with `users:update` or `staff-roles:update` could hand out what they did not hold.
- **A key for each page:** `cms-look`, `cms-options`, `cms-seo` and `cms-tracking` stand apart from `cms-settings`, and `marketing-connections` from `marketing` (`marketing:update` is gone). A migration gives each staff role the keys of the pages it already opened, so nobody loses one.
- The role editor groups the permissions as the menu does, with a search and «الكل», «عرض فقط» or «لا شيء» for a whole part. Changes of accounts and staff roles are in the activity log.
