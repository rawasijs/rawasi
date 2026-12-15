# @rawasi/nest-approvals

Ready approvals module: request, inbox, decide/cancel, history, hooks.

```bash
pnpm add @rawasi/nest-approvals
```

```ts
ApprovalsModule.forRoot({
  store: new PrismaApprovalRepository(prisma),
  workflows: {
    expense: {
      steps: ({ data }) => (Number(data?.amount) > 500_000 ? [manager, finance] : [manager]),
      onApproved: ({ request }) => expenses.markApproved(request.subjectId),
    },
  },
  delegationsFor: (userId) => delegations.activeFor(userId),
});
// anywhere: await approvals.request({ subjectType: 'expense', subjectId, requesterId, data })
```

Routes: `GET /approvals/inbox` (what this person may decide, delegations included),
`GET /approvals?subjectType&subjectId`, `GET /approvals/:id`, `POST /approvals/:id/decision`,
`POST /approvals/:id/cancel`. Two people deciding at once: the store's version makes one retry,
never overwrite. Codes: `APPROVAL_NOT_PENDING`, `APPROVAL_NOT_ALLOWED`, `APPROVAL_SELF`, …

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
