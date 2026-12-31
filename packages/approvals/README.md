# @rawasi/approvals

Multi-step approvals with delegation.

```bash
pnpm add @rawasi/approvals
```

```ts
let request = startApproval({
  id,
  subjectType: 'expense',
  subjectId,
  requesterId,
  createdAt: now,
  steps: [
    { name: 'Manager', approvers: [{ type: 'role', roleId: 'manager' }] },
    { name: 'Finance', approvers: [{ type: 'permission', key: 'expenses:approve' }], required: 2 },
  ],
});
({ request } = decide(request, actor, 'approve', now)); // ApprovalError: NOT_AN_APPROVER, SELF_APPROVAL, ALREADY_DECIDED…
```

Delegation through `actor.actingFor`; decisions record who acted for whom. Standing in for someone
gives nobody their own request to approve, nor a second say on a step. Pure: store the request
with the template's versioned repository so two people deciding at once cannot overwrite each other.

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
