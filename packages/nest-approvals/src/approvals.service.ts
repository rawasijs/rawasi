import { randomUUID } from 'node:crypto';
import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import {
  ApprovalError,
  cancel,
  decide,
  eligibleAs,
  startApproval,
  type Actor,
  type ApprovalRequest,
} from '@rawasi/approvals';
import { AppError } from '@rawasi/nest-common';
import { BASE_ERROR_CODES } from '@rawasi/shared';
import {
  actorKeys,
  APPROVAL_ERROR_CODES,
  APPROVALS_OPTIONS,
  approverKeys,
  type ApprovalsModuleOptions,
  type ApprovalWorkflow,
} from './options';

const RETRIES = 3;

function toAppError(e: ApprovalError): AppError {
  switch (e.code) {
    case 'NOT_PENDING':
      return AppError.of(
        HttpStatus.CONFLICT,
        APPROVAL_ERROR_CODES.APPROVAL_NOT_PENDING,
        'This request is no longer pending',
      );
    case 'ALREADY_DECIDED':
      return AppError.of(
        HttpStatus.CONFLICT,
        APPROVAL_ERROR_CODES.APPROVAL_ALREADY_DECIDED,
        'You already decided on this step',
      );
    case 'SELF_APPROVAL':
      return AppError.of(
        HttpStatus.FORBIDDEN,
        APPROVAL_ERROR_CODES.APPROVAL_SELF,
        'You cannot approve your own request',
      );
    default:
      return AppError.of(
        HttpStatus.FORBIDDEN,
        APPROVAL_ERROR_CODES.APPROVAL_NOT_ALLOWED,
        'You cannot decide on this request',
      );
  }
}

/** Approvals for the module's routes and for the project's services (`request(...)`). */
@Injectable()
export class ApprovalsService {
  private readonly logger = new Logger(ApprovalsService.name);

  constructor(@Inject(APPROVALS_OPTIONS) private readonly options: ApprovalsModuleOptions) {}

  private now(): Date {
    return (this.options.now ?? (() => new Date()))();
  }

  private workflow(subjectType: string): ApprovalWorkflow {
    const w = this.options.workflows[subjectType];
    if (!w)
      throw AppError.of(
        HttpStatus.BAD_REQUEST,
        APPROVAL_ERROR_CODES.APPROVAL_UNKNOWN_TYPE,
        `No approval workflow for "${subjectType}"`,
      );
    return w;
  }

  /** The deciding person, with anyone who delegated to them. */
  async actorFrom(user: unknown): Promise<Actor> {
    const base = this.options.actor
      ? await this.options.actor(user)
      : (() => {
          const u = (user ?? {}) as {
            id?: string;
            userId?: string;
            permissions?: string[];
            roleIds?: string[];
            claims?: { roleIds?: string[] };
          };
          return {
            id: u.userId ?? u.id ?? '',
            permissions: u.permissions ?? [],
            roleIds: u.roleIds ?? u.claims?.roleIds ?? [],
          };
        })();
    if (!base.id)
      throw AppError.of(
        HttpStatus.UNAUTHORIZED,
        BASE_ERROR_CODES.UNAUTHENTICATED,
        'Sign in to continue',
      );
    const actingFor = this.options.delegationsFor ? await this.options.delegationsFor(base.id) : [];
    return actingFor.length ? { ...base, actingFor } : base;
  }

  /** Starts an approval for a subject. Call it from the service that creates the expense, leave… */
  async request(
    subjectType: string,
    subjectId: string,
    requesterId: string,
    data?: Record<string, unknown>,
  ): Promise<ApprovalRequest> {
    const w = this.workflow(subjectType);
    const steps =
      typeof w.steps === 'function'
        ? await w.steps({ subjectId, requesterId, ...(data ? { data } : {}) })
        : w.steps;
    const req = startApproval({
      id: randomUUID(),
      subjectType,
      subjectId,
      requesterId,
      steps,
      createdAt: this.now(),
    });
    await this.options.store.create(req, approverKeys(req));
    return req;
  }

  async get(id: string): Promise<ApprovalRequest> {
    const found = await this.options.store.find(id);
    if (!found)
      throw AppError.of(
        HttpStatus.NOT_FOUND,
        BASE_ERROR_CODES.NOT_FOUND,
        'Approval request not found',
      );
    return found.request;
  }

  /** Decides as the actor; retries when someone else decided at the same moment. */
  async decide(
    id: string,
    actor: Actor,
    decision: 'approve' | 'reject',
    comment?: string,
  ): Promise<ApprovalRequest> {
    for (let attempt = 0; attempt < RETRIES; attempt++) {
      const found = await this.options.store.find(id);
      if (!found)
        throw AppError.of(
          HttpStatus.NOT_FOUND,
          BASE_ERROR_CODES.NOT_FOUND,
          'Approval request not found',
        );
      const w = this.workflow(found.request.subjectType);
      let result: ReturnType<typeof decide>;
      try {
        result = decide(found.request, actor, decision, this.now(), {
          allowSelfApproval: w.allowSelfApproval,
          ...(comment ? { comment } : {}),
        });
      } catch (e) {
        throw e instanceof ApprovalError ? toAppError(e) : e;
      }
      if (
        !(await this.options.store.save(
          result.request,
          found.version,
          approverKeys(result.request),
        ))
      )
        continue;
      if (result.outcome === 'approved') await this.hook(w.onApproved, result.request, actor.id);
      if (result.outcome === 'rejected') await this.hook(w.onRejected, result.request, actor.id);
      return result.request;
    }
    throw AppError.of(
      HttpStatus.CONFLICT,
      BASE_ERROR_CODES.CONFLICT,
      'The request changed while you were deciding; try again',
    );
  }

  async cancel(id: string, actorId: string): Promise<ApprovalRequest> {
    const found = await this.options.store.find(id);
    if (!found)
      throw AppError.of(
        HttpStatus.NOT_FOUND,
        BASE_ERROR_CODES.NOT_FOUND,
        'Approval request not found',
      );
    let next: ApprovalRequest;
    try {
      next = cancel(found.request, actorId, this.now());
    } catch (e) {
      throw e instanceof ApprovalError ? toAppError(e) : e;
    }
    if (!(await this.options.store.save(next, found.version, []))) {
      throw AppError.of(
        HttpStatus.CONFLICT,
        BASE_ERROR_CODES.CONFLICT,
        'The request changed; reload it',
      );
    }
    await this.hook(this.workflow(next.subjectType).onCancelled, next, actorId);
    return next;
  }

  /** What this person may decide now. */
  async inbox(actor: Actor, q: { page: number; limit: number; subjectType?: string }) {
    const page = await this.options.store.inbox(actorKeys(actor), q);
    // The keys find candidates; the rules (self-approval, already decided) have the last word.
    return {
      ...page,
      data: page.data.filter(
        (r) =>
          eligibleAs(r, actor, {
            allowSelfApproval: this.options.workflows[r.subjectType]?.allowSelfApproval,
          }) !== null,
      ),
    };
  }

  forSubject(subjectType: string, subjectId: string) {
    return this.options.store.forSubject(subjectType, subjectId);
  }

  private async hook(
    fn: ((e: { request: ApprovalRequest; actorId: string }) => unknown) | undefined,
    request: ApprovalRequest,
    actorId: string,
  ) {
    if (!fn) return;
    try {
      await fn({ request, actorId });
    } catch (e) {
      this.logger.error(
        `Approval hook failed for ${request.subjectType} ${request.subjectId} (request ${request.id})`,
        e instanceof Error ? e.stack : String(e),
      );
    }
  }
}
