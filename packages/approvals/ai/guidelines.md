Multi-step approvals, pure: no store, no clock. `startApproval({ …, steps })`, then `decide(request, actor,
'approve' | 'reject', now, { comment })` (gives `{ request }`) or `cancel(request, actorId, now)`: a new
request each time, or an `ApprovalError` with a code. Save what it gives with a version check.

- **In a project with the `approvals` feature, never call it yourself:** the module does. A record that needs
  a yes asks with `APPROVALS` (`apps/api/src/modules/approvals/interfaces/approvals.interface.ts`).
- Steps are decided in order; a step is done when `required` of its approvers agreed, and one refusal closes
  the request.
- Approvers are rules (`user`, `role`, `permission`), read against the actor as they are now, not as they
  were when it was asked for.
- Nobody approves their own request, whether as themselves or in the place of someone who handed theirs
  over, and nobody has two says on a step. Whoever stands in for someone has them in `actor.actingFor`.
