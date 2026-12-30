---
title: Organizations and teams
description: Every customer is an organization with its own members, roles, teams and subscription; the app's staff run them all; and generated modules belong to one from day one.
---

Every project started from Rawasi is built on organizations: each customer is an organization (a
company, an establishment, a branch), and what is its stays its own. A one-company app has one
organization (`pnpm db:seed` makes it, named `APP_NAME`) and shows nothing about organizations; a
SaaS has one per customer.

## The organization a request acts in

Every request sends the organization it acts in in the `x-organization-id` header, and the web and
phone apps send it themselves: someone in more than one picks theirs from the menu (from «More» on
the phone), and the app remembers it for next time.

A route that asks for an organization key checks the person's role there on every request
(`@rawasi/nest-organizations`), takes its id with `@OrganizationId()`, and **every query it makes
filters by it**:

| Code                      | When                                                   |
| ------------------------- | ------------------------------------------------------ |
| `ORGANIZATION_REQUIRED`   | The request sent no organization                       |
| `ORGANIZATION_NOT_MEMBER` | The person is not one of its members                   |
| `ORGANIZATION_SUSPENDED`  | The app's staff suspended it                           |
| `ORGANIZATION_NOT_FOUND`  | No organization has that id (the app's staff see this) |

## Members, roles and teams

Each organization has its own roles, which its people edit on «Roles and permissions», starting
with three: the **owner** (every key, never edited), the **manager** (every organization key) and
the **member** (viewing only, the default). The rules come from the package:

- An organization keeps one owner at least, and only an owner names or changes an owner.
- Nobody changes their own role, or gives keys they do not hold.
- The plan's member limit (`limits.members`) counts the invitations waiting.

One member may be given permissions besides their role, or have some taken: see
[Permissions](/rawasi/en/guides/permissions/).

People join by invitation: an emailed link where someone new writes their name and a password, and
someone with an account joins in one tap. Teams are groups of members, each with its leads.

## The app's staff

Keys marked `platform` in `apps/api/src/common/permissions.ts` are for the people who run the app
itself, given by a staff role (`users.roleId`) or `isAdmin`: the site's content, and under
`/platform` every organization (taken on for an owner by email, and suspended), every account and
the staff roles. A staff role's organization keys work in every organization, for support.

## Signing up

`SIGN_UP=closed` (the default): the staff take organizations on, and people join by invitation.
`SIGN_UP=open`: the sign-in page shows «Create an account», anyone can sign up (their account and
their organization, which they own), and make more organizations from the «Organization» page.

## Your modules

What `make:module` writes belongs to the organization: an `organization_id` column, every query
filtered by it, refs checked inside the organization, and an end-to-end spec that checks another
organization sees none of it. A new module's keys are the owner's at once; the owner gives them to
the other roles from the roles page. See [Generators](/rawasi/en/guides/generators/).
