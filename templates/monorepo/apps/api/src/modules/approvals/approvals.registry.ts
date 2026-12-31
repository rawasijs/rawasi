import { randomUUID } from 'node:crypto';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { startApproval } from '@rawasi/approvals';
import { JOB_QUEUE, type JobQueue } from '@rawasi/nest-jobs';
import { CLOCK, type Clock } from '../../common/clock';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { ruleOf, stepsFor, stuckStep, type PathStep } from './common/path';
import type { ApprovalKind, AskFor, IApprovals } from './interfaces/approvals.interface';
import {
  APPROVALS_REPOSITORY,
  type IApprovalsRepository,
  type RequestRow,
} from './interfaces/approvals.repository.interface';
import { APPROVAL_TURN } from './jobs/approvals.jobs';

/** What is asked for: by a person, or by a module for a record of its own. */
export type NewRequest = Pick<
  RequestRow,
  | 'scopeId'
  | 'typeId'
  | 'typeName'
  | 'title'
  | 'details'
  | 'amount'
  | 'requesterId'
  | 'subjectType'
  | 'subjectId'
> & { path: readonly PathStep[] };

/** The kinds of records the app's modules ask approvals for, and the asking itself. */
@Injectable()
export class ApprovalsRegistry implements IApprovals {
  private readonly known = new Map<string, ApprovalKind>();

  constructor(
    @Inject(APPROVALS_REPOSITORY) private readonly repo: IApprovalsRepository,
    @Inject(JOB_QUEUE) private readonly jobs: JobQueue,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  kind(key: string, kind: ApprovalKind): void {
    this.known.set(key, kind);
  }
  kinds(): ReadonlyMap<string, ApprovalKind> {
    return this.known;
  }

  async ask(r: AskFor): Promise<{ id: string } | null> {
    const type = await this.repo.typeOfKind(r.scopeId, r.kind);
    const amount = r.amount ?? null;
    const path = type?.isActive ? stepsFor(type.steps, amount) : [];
    if (!type || path.length === 0) return null;
    return this.start({
      scopeId: r.scopeId,
      ...{ typeId: type.id, typeName: type.name },
      ...{ title: r.title, details: r.details ?? null, amount },
      requesterId: r.requesterId,
      ...{ subjectType: r.kind, subjectId: r.subjectId },
      path,
    });
  }

  async stateOf(scopeId: string, kind: string, subjectId: string) {
    const last = await this.repo.latestOf(scopeId, kind, subjectId);
    return last && { id: last.id, status: last.status };
  }

  /** Refused when a step of it could never be finished: whoever asks cannot agree to their own. */
  async start({ path, ...request }: NewRequest): Promise<{ id: string }> {
    const people = await this.repo.people(request.scopeId, {
      approvers: path.flatMap((s) => s.approvers),
    });
    const stuck = stuckStep(path, people, request.requesterId);
    if (path.length === 0 || stuck)
      throw AppError.of(
        HttpStatus.CONFLICT,
        ERROR_CODES.APPROVAL_STEP_EMPTY,
        'Nobody could agree to it: its path is to be changed first',
        { meta: { step: stuck?.name ?? request.typeName } },
      );
    const id = randomUUID();
    const { subjectType, subjectId, requesterId } = request;
    const started = startApproval({
      ...{ id, subjectType, subjectId, requesterId, createdAt: this.now() },
      steps: path.map((s) => ({
        name: s.name,
        required: s.required,
        approvers: s.approvers.map(ruleOf),
      })),
    });
    await this.repo.create({ ...request, ...started });
    await this.jobs.enqueue(APPROVAL_TURN, { requestId: id, step: 0 });
    return { id };
  }
}
