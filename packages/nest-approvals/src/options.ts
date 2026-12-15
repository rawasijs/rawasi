import type { Actor, ApprovalRequest, ApprovalStep } from '@rawasi/approvals';

/**
 * Persistence; the Prisma and TypeORM templates implement it. `approverKeys` are the current
 * step's approvers flattened (`user:<id>`, `role:<id>`, `perm:<key>`), stored beside the request
 * so the inbox is one indexed query.
 */
export interface ApprovalStore {
  create(request: ApprovalRequest, approverKeys: string[]): Promise<void>;
  find(id: string): Promise<{ request: ApprovalRequest; version: number } | null>;
  /** False when someone saved it since it was read (the service then reads again and retries). */
  save(request: ApprovalRequest, expectedVersion: number, approverKeys: string[]): Promise<boolean>;
  /** Pending requests whose current step lists any of these keys. */
  inbox(
    keys: string[],
    q: { page: number; limit: number; subjectType?: string },
  ): Promise<{ data: ApprovalRequest[]; total: number }>;
  forSubject(subjectType: string, subjectId: string): Promise<ApprovalRequest[]>;
}

export interface ApprovalEvent {
  request: ApprovalRequest;
  /** Who made the final decision (or cancelled). */
  actorId: string;
}

/** What a kind of request needs, and what happens when it is decided. */
export interface ApprovalWorkflow {
  /** Fixed steps, or steps computed per request (an amount over a limit adds a step). */
  steps:
    | ApprovalStep[]
    | ((ctx: {
        subjectId: string;
        requesterId: string;
        data?: Record<string, unknown>;
      }) => Promise<ApprovalStep[]> | ApprovalStep[]);
  allowSelfApproval?: boolean;
  /**
   * Run after the decision is saved. Keep them idempotent; for an action that must not be lost,
   * write an outbox event here and do the work from the relay.
   */
  onApproved?: (e: ApprovalEvent) => Promise<void> | void;
  onRejected?: (e: ApprovalEvent) => Promise<void> | void;
  onCancelled?: (e: ApprovalEvent) => Promise<void> | void;
}

export interface ApprovalsModuleOptions {
  store: ApprovalStore;
  /** One workflow per subject type (`expense`, `leave`, `quotation`). */
  workflows: Record<string, ApprovalWorkflow>;
  /**
   * The deciding person from the request's user. Default: `id` = `user.userId ?? user.id`,
   * `permissions`, and `roleIds` from `user.roleIds ?? user.claims.roleIds`.
   */
  actor?: (user: unknown) => Actor | Promise<Actor>;
  /** People who delegated their approvals to this user today. */
  delegationsFor?: (userId: string) => Promise<Actor[]> | Actor[];
  now?: () => Date;
}

export const APPROVALS_OPTIONS = Symbol('APPROVALS_OPTIONS');

/** Error codes the module answers with; add them to the project's ERROR_CODES and locales. */
export const APPROVAL_ERROR_CODES = {
  APPROVAL_NOT_PENDING: 'APPROVAL_NOT_PENDING',
  APPROVAL_NOT_ALLOWED: 'APPROVAL_NOT_ALLOWED',
  APPROVAL_SELF: 'APPROVAL_SELF',
  APPROVAL_ALREADY_DECIDED: 'APPROVAL_ALREADY_DECIDED',
  APPROVAL_UNKNOWN_TYPE: 'APPROVAL_UNKNOWN_TYPE',
} as const;

/** The keys a step's approvers are stored under. */
export function approverKeys(request: ApprovalRequest): string[] {
  if (request.status !== 'pending') return [];
  return (request.steps[request.currentStep]?.approvers ?? []).map((a) =>
    a.type === 'user'
      ? `user:${a.userId}`
      : a.type === 'role'
        ? `role:${a.roleId}`
        : `perm:${a.key}`,
  );
}

/** The keys an actor matches, delegators included. */
export function actorKeys(actor: Actor): string[] {
  const one = (a: Actor) => [
    `user:${a.id}`,
    ...(a.roleIds ?? []).map((r) => `role:${r}`),
    ...(a.permissions ?? []).map((p) => `perm:${p}`),
  ];
  return [...new Set([...one(actor), ...(actor.actingFor ?? []).flatMap(one)])];
}
