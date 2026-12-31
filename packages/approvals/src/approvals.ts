export type ApproverRule =
  | { type: 'user'; userId: string }
  | { type: 'role'; roleId: string }
  | { type: 'permission'; key: string };

export interface ApprovalStep {
  name: string;
  approvers: ApproverRule[];
  /** How many different approvers must approve this step (default 1). */
  required?: number;
}

export interface Decision {
  step: number;
  actorId: string;
  /** Set when the actor decided as a delegate for someone else. */
  onBehalfOf?: string;
  decision: 'approve' | 'reject';
  comment?: string;
  at: Date;
}

export const APPROVAL_STATUSES = ['pending', 'approved', 'rejected', 'cancelled'] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];

export interface ApprovalRequest {
  id: string;
  /** What is being approved (`expense`, `quotation`, `leave`) and its id. */
  subjectType: string;
  subjectId: string;
  requesterId: string;
  /** The steps as they were when requested: a later change to the workflow does not move it. */
  steps: ApprovalStep[];
  currentStep: number;
  status: ApprovalStatus;
  decisions: Decision[];
  createdAt: Date;
  closedAt?: Date | null;
}

export interface Actor {
  id: string;
  roleIds?: readonly string[];
  permissions?: readonly string[];
  /** People this actor may decide for today (active delegations). */
  actingFor?: readonly Actor[];
}

export type ApprovalErrorCode =
  | 'NOT_PENDING'
  | 'NOT_AN_APPROVER'
  | 'SELF_APPROVAL'
  | 'ALREADY_DECIDED'
  | 'NOT_REQUESTER'
  | 'NO_STEPS';

export class ApprovalError extends Error {
  constructor(readonly code: ApprovalErrorCode) {
    super(code);
    this.name = 'ApprovalError';
  }
}

export interface ApprovalOptions {
  /** Let the requester approve their own request (default false). */
  allowSelfApproval?: boolean;
}

function matches(rule: ApproverRule, a: Actor): boolean {
  if (rule.type === 'user') return rule.userId === a.id;
  if (rule.type === 'role') return (a.roleIds ?? []).includes(rule.roleId);
  return (a.permissions ?? []).includes(rule.key);
}

export function startApproval(
  input: Omit<ApprovalRequest, 'currentStep' | 'status' | 'decisions' | 'closedAt'>,
): ApprovalRequest {
  if (input.steps.length === 0) throw new ApprovalError('NO_STEPS');
  return { ...input, currentStep: 0, status: 'pending', decisions: [] };
}

/** Who had their say on the current step: whoever pressed, and whoever they stood in for. */
const decidedOn = (request: ApprovalRequest): Set<string> =>
  new Set(
    request.decisions
      .filter((d) => d.step === request.currentStep)
      .flatMap((d) => [d.actorId, ...(d.onBehalfOf ? [d.onBehalfOf] : [])]),
  );

/**
 * The identity the actor may decide as on the current step: themselves, or someone who
 * delegated to them. Null when they may not decide.
 */
export function eligibleAs(
  request: ApprovalRequest,
  actor: Actor,
  options: ApprovalOptions = {},
): { as: string; delegated: boolean } | null {
  if (request.status !== 'pending') return null;
  const step = request.steps[request.currentStep];
  if (!step) return null;
  // Standing in for someone else gives nobody their own request, nor a second say on a step.
  if (!options.allowSelfApproval && actor.id === request.requesterId) return null;
  const decided = decidedOn(request);
  if (decided.has(actor.id)) return null;
  const candidates: { who: Actor; delegated: boolean }[] = [
    { who: actor, delegated: false },
    ...(actor.actingFor ?? []).map((who) => ({ who, delegated: true })),
  ];
  for (const c of candidates) {
    if (decided.has(c.who.id)) continue;
    if (!options.allowSelfApproval && c.who.id === request.requesterId) continue;
    if (step.approvers.some((r) => matches(r, c.who)))
      return { as: c.who.id, delegated: c.delegated };
  }
  return null;
}

function why(request: ApprovalRequest, actor: Actor, options: ApprovalOptions): ApprovalErrorCode {
  if (request.status !== 'pending') return 'NOT_PENDING';
  const step = request.steps[request.currentStep]!;
  const identities = [actor, ...(actor.actingFor ?? [])];
  const decided = decidedOn(request);
  if (identities.some((a) => decided.has(a.id))) return 'ALREADY_DECIDED';
  if (
    !options.allowSelfApproval &&
    actor.id === request.requesterId &&
    step.approvers.some((r) => identities.some((a) => matches(r, a)))
  )
    return 'SELF_APPROVAL';
  return 'NOT_AN_APPROVER';
}

/**
 * Records one decision and moves the request on: a rejection closes it; an approval counts
 * toward the step's `required`, and the last step's completion approves the whole request.
 * Returns a new request (the input is not changed) and what happened.
 */
export function decide(
  request: ApprovalRequest,
  actor: Actor,
  decision: 'approve' | 'reject',
  now: Date,
  options: ApprovalOptions & { comment?: string } = {},
): { request: ApprovalRequest; outcome: 'step_approved' | 'approved' | 'rejected' | 'recorded' } {
  const as = eligibleAs(request, actor, options);
  if (!as) throw new ApprovalError(why(request, actor, options));
  const entry: Decision = {
    step: request.currentStep,
    actorId: actor.id,
    ...(as.delegated ? { onBehalfOf: as.as } : {}),
    decision,
    ...(options.comment ? { comment: options.comment } : {}),
    at: now,
  };
  const next: ApprovalRequest = { ...request, decisions: [...request.decisions, entry] };
  if (decision === 'reject')
    return { request: { ...next, status: 'rejected', closedAt: now }, outcome: 'rejected' };

  const step = request.steps[request.currentStep]!;
  const approvals = next.decisions.filter(
    (d) => d.step === request.currentStep && d.decision === 'approve',
  ).length;
  if (approvals < (step.required ?? 1)) return { request: next, outcome: 'recorded' };
  if (request.currentStep + 1 >= request.steps.length) {
    return { request: { ...next, status: 'approved', closedAt: now }, outcome: 'approved' };
  }
  return { request: { ...next, currentStep: request.currentStep + 1 }, outcome: 'step_approved' };
}

/** Only the requester cancels, and only while it is pending. */
export function cancel(request: ApprovalRequest, actorId: string, now: Date): ApprovalRequest {
  if (request.status !== 'pending') throw new ApprovalError('NOT_PENDING');
  if (actorId !== request.requesterId) throw new ApprovalError('NOT_REQUESTER');
  return { ...request, status: 'cancelled', closedAt: now };
}

/** Who can act on the current step (to notify them). */
export function currentApprovers(request: ApprovalRequest): ApproverRule[] {
  return request.status === 'pending' ? (request.steps[request.currentStep]?.approvers ?? []) : [];
}
