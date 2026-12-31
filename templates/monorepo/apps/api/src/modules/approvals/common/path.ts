import type { Actor, ApprovalRequest, ApproverRule } from '@rawasi/approvals';

/** Who decides on a step: a person, or whoever holds a role. */
export interface Approver {
  type: 'user' | 'role';
  id: string;
}

/** A step of a kind of request, as its path is written. */
export interface PathStep {
  name: string;
  approvers: Approver[];
  /** How many of them must agree. */
  required: number;
  /** Only for requests over this amount (halalas); null for every one. */
  above: number | null;
}

/** Someone who may be asked: with the role they hold there. */
export interface Person {
  id: string;
  name: string;
  email: string;
  locale: string;
  roleId: string | null;
}

/** The steps a request of this amount goes through. */
export const stepsFor = (path: readonly PathStep[], amount: number | null): PathStep[] =>
  path.filter((s) => s.above === null || (amount !== null && amount > s.above));

export const ruleOf = (a: Approver): ApproverRule =>
  a.type === 'user' ? { type: 'user', userId: a.id } : { type: 'role', roleId: a.id };
export const approverOf = (r: ApproverRule): Approver | null =>
  r.type === 'user'
    ? { type: 'user', id: r.userId }
    : r.type === 'role'
      ? { type: 'role', id: r.roleId }
      : null;

export const isApprover = (approvers: readonly Approver[], p: Pick<Person, 'id' | 'roleId'>) =>
  approvers.some((a) => a.id === (a.type === 'user' ? p.id : p.roleId));

/**
 * The first step that could never be finished: fewer people may agree to it than it asks for, the
 * one who asks left out (nobody approves their own request). Null when each can.
 */
export function stuckStep(
  steps: readonly PathStep[],
  people: readonly Person[],
  requesterId: string,
): PathStep | null {
  return (
    steps.find(
      (s) =>
        people.filter((p) => p.id !== requesterId && isApprover(s.approvers, p)).length <
        s.required,
    ) ?? null
  );
}

export const actorOf = (p: Pick<Person, 'id' | 'roleId'>): Actor => ({
  id: p.id,
  roleIds: p.roleId ? [p.roleId] : [],
});

/** Whom a request waits for, as it is kept beside it: `user:<id>`, `role:<id>`. */
const waitsFor = (r: ApproverRule): string =>
  r.type === 'user' ? `user:${r.userId}` : r.type === 'role' ? `role:${r.roleId}` : `key:${r.key}`;

/**
 * The keys of a request's current step, for finding what waits for someone in one question: its
 * approvers, and `not:<id>` for whoever may not decide on it (who asked, who already has).
 */
export function turnsOf(r: ApprovalRequest): string[] {
  const step = r.status === 'pending' ? r.steps[r.currentStep] : undefined;
  if (!step) return [];
  const decided = r.decisions
    .filter((d) => d.step === r.currentStep)
    .flatMap((d) => [d.actorId, ...(d.onBehalfOf ? [d.onBehalfOf] : [])]);
  return [
    ...new Set([
      ...step.approvers.map(waitsFor),
      ...[r.requesterId, ...decided].map((id) => `not:${id}`),
    ]),
  ];
}
/** The keys that find what waits for one person, and the one that leaves theirs out. */
export const keysOf = (p: Pick<Person, 'id' | 'roleId'>) => ({
  any: [`user:${p.id}`, ...(p.roleId ? [`role:${p.roleId}`] : [])],
  none: `not:${p.id}`,
});
