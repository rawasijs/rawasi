---
'create-rawasi': minor
---

The starter's web and phone apps work in organizations. The session acts in one (remembered between
visits) and the shared client sends it with every request (`x-organization-id`); what a person may
do is their staff role's keys and their role's there. The web app has a switcher in the menu (only
for someone in more than one), the organization's people (invite, change a role, let go, the
invitations waiting), its teams and their leads, its own roles (the owner's never edited), its
details (CR and VAT numbers), leaving it and making another; under «إدارة التطبيق» every
organization (taken on for an owner by email, suspended), every account and the staff roles; and a
sign-up page while the API takes sign-ups (`GET /auth/sign-up`). An invitation to someone with an
account joins them with the link alone. The phone app lists the organization's people (change a
role, let go, invite) and moves between organizations under «المزيد». `/auth/me` lists a person's
organizations in the order they joined them, so they act in the first one until they choose.
