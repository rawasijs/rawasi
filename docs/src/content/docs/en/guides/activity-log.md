---
title: The activity log
description: Who changed what and when, recorded by every module, generated ones included.
---

A project made with the activity log (the `audit` feature: on by default, or `pnpm rawasi add
audit` later) keeps every change in an `audit_logs` table: who made it, when, from which request,
and what changed. Nothing in the app edits or deletes an entry.

## What is recorded

- **Every module `make:module` writes:** each create (the record as it was made), update (only
  the fields that changed, before and after) and delete (the record as it was).
- **The starter's own:** roles (their keys included) and members (a role changed, a member
  removed).
- Passwords, tokens and secrets are always shown as `[redacted]`; `createdAt` and `updatedAt`
  are left out. An update that changed nothing records nothing.

With organizations, each entry belongs to the organization it happened in, and each organization
sees only its own.

## Reading it

The web app's «سجل النشاطات» page (the `audit:view` key: every member's role holds it at first,
take it away in the roles screen) lists the entries newest first, by action and kind of record.
The API: `GET /api/v1/audit` with `entityType`, `entityId`, `actorId`, `action` and paging, and
`GET /api/v1/audit/entity-types`.

## Recording your own

In a service, the `AUDIT` trail (the module is global: no import to add):

```ts
import { AUDIT, type IAuditTrail } from '../audit/interfaces/audit-trail.interface';

constructor(@Inject(AUDIT) private readonly audit: IAuditTrail) {}

await this.audit.record(
  {
    entityType: 'invoices',
    entityId: invoice.id,
    action: 'updated',
    description: 'Marked as paid',
    before: { status: 'sent' },
    after: { status: 'paid' },
    scopeId: organizationId,
  },
  tx, // inside a transaction: the entry commits or rolls back with the change
);
```

The person and the request come from the request's context; a job's entries name the system.
