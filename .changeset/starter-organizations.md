---
'create-rawasi': minor
---

The starter is built on organizations (@rawasi/nest-organizations). Every customer is an
organization with its own members, roles (which its own people edit, starting from an owner, a
manager and a member), invitations and teams; a route naming an organization key acts in the one
sent in `x-organization-id`, and its queries filter by it. The permission catalog marks the
platform's keys (the site's content, `/platform`: every organization, every account and the staff
roles) apart from each organization's. Subscriptions belong to the organization, its plan's
`members` limit counts invitations, and invoice emails go to its owners. `SIGN_UP=open` lets anyone
sign up (an account and its organization); closed (the default), the staff take organizations on
and people join by invitation, a one-company app keeping the seed's organization. New tables and
migrations (organizations, organization roles, memberships, teams and their members; invitations
now per organization; `roles` are the staff's), the organization error codes in Arabic, and e2e
tests that one organization never sees another's members, roles, teams or invitations.
