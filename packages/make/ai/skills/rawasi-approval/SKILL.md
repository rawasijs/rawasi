---
name: rawasi-approval
description: Make a record of this project wait until the right people agree to it. Use when asked for an approval, a manager's sign-off, «موافقة», a limit over which someone else must agree, "approved by", or a workflow of steps for expenses, discounts, refunds, orders or leave.
---

# What needs others to agree first

Kinds of requests, their steps, who decides, standing in for someone away, the emails and the morning
reminder are ready («الموافقات»). Never add an `approved_by`, a list of what waits or a check of the
manager's role to a module: its records ask instead.

**Is it only a request, with no record behind it** (leave, a purchase)? Then write no code: the team adds the
kind in the web app, under «أنواع الطلبات والموافقات» in the settings, and people ask from «الموافقات».

**A record of the project's own** (an expense, a discount):

1. **A status of its own**, with one that waits (`waiting`, `approved`, `rejected`), and what may only be done
   once approved refused before it in the service.
2. **Its kind**, told once in the service's `onModuleInit` (`@Inject(APPROVALS) approvals: IApprovals`,
   global):

   ```ts
   this.approvals.kind('expenses', {
     label: { ar: 'صرف مصروف', en: 'Paying an expense' },
     hasAmount: true,
     page: (id) => `/expenses/${id}`,
     approved: ({ subjectId }) => this.repo.settle(subjectId, 'approved'),
     rejected: ({ subjectId }) => this.repo.settle(subjectId, 'rejected'),
   });
   ```

   The two run in a job that is tried again when they throw: written so that a second run changes nothing
   (`where: { id, status: 'waiting' }`). `rejected` runs when the request is withdrawn too.

3. **Asking**, after the record is committed as `waiting`:

   ```ts
   const asked = await this.approvals.ask({
     ...{ scopeId, kind: 'expenses', subjectId: expense.id, requesterId: me.userId },
     ...{ title: expense.title, amount: expense.amount },
   });
   if (!asked) await this.repo.settle(expense.id, 'approved');
   ```

   Null: the team set no path for this kind, or no step for this amount. `APPROVAL_STEP_EMPTY` (409): a step has
   nobody left who may agree; let it reach the person, and leave the record one they can send again.

4. **On its page**, how it stands: `approvals.stateOf(scopeId, 'expenses', id)` gives the request's id, for a
   link to `/approvals/<id>`.
5. **Test it:** a type with a path and the record waits; approved, it goes on; refused, it does not; without a
   path it goes on at once.
