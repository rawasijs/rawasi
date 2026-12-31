---
title: Approvals
description: Requests that go on only once the right people agree, step by step, and who stands in for someone away.
---

A project made with approvals (the `approvals` feature, which needs `accounts`: on by default, or added later
with `pnpm rawasi add approvals`) has one place for whatever needs a yes: a purchase, leave, an advance, or any
record of your own.

## Kinds of requests and their path

Under **Settings → «أنواع الطلبات والموافقات»** (kinds of requests and approvals) you add a kind and its steps,
with no code. Each step has:

- **Who agrees:** people by name, or whoever holds a role.
- **How many of them are enough:** one, or more.
- **Over which amount:** a step for the large ones only, like "the general manager, over 5,000 riyals".

A changed path is for new requests. What was asked for before goes on along the path it started with.

## From the request to the decision

1. **Someone asks:** «الموافقات» → «طلب جديد» (new request), a kind, and what they need. They see whom it will
   go through.
2. **It reaches the first who decide:** by email and in the app, and the number shows beside «الموافقات» in
   the menu and on the home page.
3. **They agree or refuse:** a refusal needs a reason and closes the request. An agreement takes it to the next
   step.
4. **The one who asked is told**, and its page keeps who decided, when, and what they wrote.

Whoever asked may withdraw it while it waits. Every morning at 7:40, those with something waiting are reminded.

All of it is in the phone app too: what waits for you, deciding on it, and a new request. A notification opens
the request itself.

### What is not allowed

- **Nobody approves their own request**, even when they are one of those who decide, nor in someone's place.
- **A request that could never be finished is not taken:** when a step has too few people left to agree, that
  is said as it is sent.
- **A person decides:** [connected programs](../connections/) neither agree nor refuse, whatever they were
  let do.

## While someone is away

Under «من ينوب عني» (who stands in for me) a person picks someone, from a day to a day. What waits for them
goes to that person on those days, and the request shows in whose place they decided.

## Your own records

An expense, a discount, a quotation: any record may wait for a yes before it goes on. Tell its kind once, as its
module starts:

```ts
import { APPROVALS, type IApprovals } from '../approvals/interfaces/approvals.interface';

constructor(@Inject(APPROVALS) private readonly approvals: IApprovals) {}

onModuleInit() {
  this.approvals.kind('expenses', {
    label: { ar: 'صرف مصروف', en: 'Paying an expense' },
    hasAmount: true,
    page: (id) => `/expenses/${id}`,
    approved: ({ subjectId }) => this.repo.settle(subjectId, 'approved'),
    rejected: ({ subjectId }) => this.repo.settle(subjectId, 'rejected'),
  });
}
```

Then ask, once the record is saved:

```ts
const asked = await this.approvals.ask({
  scopeId: organizationId, // DEFAULT_SCOPE in an app without organizations
  kind: 'expenses',
  subjectId: expense.id,
  requesterId: me.userId,
  title: expense.title,
  amount: expense.amount, // halalas
});
if (!asked) await this.repo.settle(expense.id, 'approved'); // no path set for it: no approval needed
```

The kind then shows among the kinds of requests, and the team says who agrees to it. `approved` and `rejected`
run in a background job that is tried again when it fails, so write them so that a second run changes nothing.
`rejected` runs when the request is withdrawn too.

## Permissions

| Key                                     | Opens                                                                   |
| --------------------------------------- | ----------------------------------------------------------------------- |
| `approvals:view`                        | my requests, what waits for me, and deciding on it when a step names me |
| `approvals:create`                      | asking, and withdrawing it                                              |
| `approvals:view-all`                    | everyone's requests                                                     |
| `approval-types:view`                   | the kinds of requests and their paths                                   |
| `approval-types:create, update, delete` | adding, changing and deleting them (for people only, never a program)   |

Whoever a step names decides by that alone, with no key but `approvals:view`. With
[organizations](../organizations/) each has its own kinds and requests, and sees no other's.

## Routes

```text
GET    /api/v1/approvals/requests                 mine, those waiting for me, or all
POST   /api/v1/approvals/requests                 a new request
GET    /api/v1/approvals/requests/:id             a request, its steps and what was decided
POST   /api/v1/approvals/requests/:id/decision    agree, or refuse and say why
POST   /api/v1/approvals/requests/:id/cancel      withdraw mine
GET    /api/v1/approvals/counts                   how many wait for me, and how many of mine wait for others
GET    /api/v1/approvals/delegation               who stands in for me (PUT to set, DELETE to end)
GET    /api/v1/approvals/types                    the kinds of requests (POST; PATCH and DELETE by id)
GET    /api/v1/approvals/kinds                    the app's own records that may need one
GET    /api/v1/approvals/approvers                whom a step may be given to: roles, then people
```

`pnpm db:demo` adds made-up kinds and requests in every state, so you see the pages full before you start.
