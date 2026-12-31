import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  ApprovalError,
  cancel,
  decide,
  eligibleAs,
  type Actor,
  type ApprovalRequest,
} from '@rawasi/approvals';
import type { ListQuery } from '@rawasi/nest-common';
import { JOB_QUEUE, type JobQueue } from '@rawasi/nest-jobs';
import { businessToday, paginated } from '@rawasi/shared';
import { CLOCK, type Clock } from '../../common/clock';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { ApprovalsRegistry } from './approvals.registry';
import { actorOf, approverOf, isApprover, stepsFor, type Person } from './common/path';
import type {
  ApprovalRequestDetailDto,
  ApprovalRequestDto,
  ApprovalRequestsQueryDto,
  ApprovalRequestStepDto,
  CreateApprovalRequestDto,
  DecideApprovalDto,
  MyApprovalDelegationDto,
  SetApprovalDelegationDto,
} from './dto/approval-request.dto';
import {
  APPROVALS_REPOSITORY,
  type IApprovalsRepository,
  type RequestRow,
} from './interfaces/approvals.repository.interface';
import type { ApprovalCaller, IApprovalsService } from './interfaces/approvals.service.interface';
import { APPROVAL_CLOSED, APPROVAL_TURN } from './jobs/approvals.jobs';

/** Tries when another decides on the same request at the same moment. */
const RETRIES = 4;

/** A civil day (`2027-01-15`) as the database keeps it, and back. */
const dayAt = (day: string): Date => new Date(`${day}T00:00:00.000Z`);
const dayIn = (date: Date): string => date.toISOString().slice(0, 10);

/**
 * What people ask for, and the decisions on it (the rules are @rawasi/approvals'). A request is seen
 * by whoever asked, whoever is or was on its path, and whoever sees everyone's.
 */
@Injectable()
export class ApprovalsService implements IApprovalsService {
  constructor(
    @Inject(APPROVALS_REPOSITORY) private readonly repo: IApprovalsRepository,
    private readonly registry: ApprovalsRegistry,
    @Inject(JOB_QUEUE) private readonly jobs: JobQueue,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  async list(me: ApprovalCaller, q: ListQuery<ApprovalRequestsQueryDto>) {
    if (q.scope === 'all' && !me.seesAll)
      throw AppError.forbidden(ERROR_CODES.FORBIDDEN, 'You may see only your own');
    const waiting = q.scope === 'waiting';
    const { rows, total } = await this.repo.requests(
      {
        scopeId: me.scopeId,
        search: q.search,
        typeId: q.typeId,
        // What waits is what is not decided yet, whatever else was asked.
        status: waiting ? 'pending' : q.status,
        ...(q.scope === 'mine' ? { requesterId: me.userId } : {}),
        ...(waiting ? { waitingFor: await this.identities(me) } : {}),
      },
      { skip: (q.page - 1) * q.limit, take: q.limit, oldestFirst: waiting },
    );
    const names = await this.repo.names(rows.map((r) => r.requesterId));
    return paginated(
      rows.map((r) => summary(r, names)),
      total,
      q.page,
      q.limit,
    );
  }

  async counts(me: ApprovalCaller) {
    const { scopeId } = me;
    const [waiting, mine] = await Promise.all([
      this.repo.count({ scopeId, status: 'pending', waitingFor: await this.identities(me) }),
      this.repo.count({ scopeId, status: 'pending', requesterId: me.userId }),
    ]);
    return { waiting, mine };
  }

  async get(me: ApprovalCaller, id: string): Promise<ApprovalRequestDetailDto> {
    const row = await this.repo.request(id, me.scopeId);
    const identities = await this.identities(me);
    if (!row || !(me.seesAll || onItsPath(row, me, identities))) throw notFound();
    return this.detail(row, me, identities);
  }

  async create(me: ApprovalCaller, dto: CreateApprovalRequestDto) {
    const type = await this.repo.type(me.scopeId, dto.typeId);
    // One a module asks for is never asked for by hand.
    if (!type || !type.isActive || type.kind)
      throw AppError.of(HttpStatus.BAD_REQUEST, ERROR_CODES.NOT_FOUND, 'Not asked for any more', {
        field: 'typeId',
      });
    const amount = type.asksAmount ? (dto.amount ?? null) : null;
    if (type.asksAmount && amount === null)
      throw AppError.of(HttpStatus.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR, 'Write the amount', {
        field: 'amount',
        meta: { rule: 'isNotEmpty' },
      });
    const { id } = await this.registry.start({
      scopeId: me.scopeId,
      ...{ typeId: type.id, typeName: type.name },
      ...{ title: dto.title, details: dto.details ?? null, amount },
      ...{ requesterId: me.userId, subjectType: '', subjectId: '' },
      path: stepsFor(type.steps, amount),
    });
    return this.get(me, id);
  }

  async decide(me: ApprovalCaller, id: string, dto: DecideApprovalDto) {
    const identities = await this.identities(me);
    const { outcome, step } = await this.change(me, id, (r) => {
      if (!(me.seesAll || onItsPath(r, me, identities))) throw notFound();
      const { request, outcome } = decide(r, actorWith(identities), dto.decision, this.now(), {
        comment: dto.comment,
      });
      return { next: request, outcome, step: request.currentStep };
    });
    if (outcome === 'step_approved')
      await this.jobs.enqueue(APPROVAL_TURN, { requestId: id, step });
    if (outcome === 'approved' || outcome === 'rejected')
      await this.jobs.enqueue(APPROVAL_CLOSED, { requestId: id });
    return this.get(me, id);
  }

  async cancel(me: ApprovalCaller, id: string) {
    await this.change(me, id, (r) => {
      if (r.requesterId !== me.userId) throw notFound();
      return { next: cancel(r, me.userId, this.now()) };
    });
    await this.jobs.enqueue(APPROVAL_CLOSED, { requestId: id });
    return this.get(me, id);
  }

  async delegation(me: ApprovalCaller): Promise<MyApprovalDelegationDto> {
    const row = await this.repo.delegation(me.scopeId, me.userId);
    const today = dayAt(businessToday(this.now()));
    if (!row || row.endsOn < today) return { delegation: null };
    const names = await this.repo.names([row.delegateId]);
    return {
      delegation: {
        delegate: { id: row.delegateId, name: names.get(row.delegateId) ?? '' },
        ...{ startsOn: dayIn(row.startsOn), endsOn: dayIn(row.endsOn) },
        isOn: row.startsOn <= today,
      },
    };
  }

  async setDelegation(me: ApprovalCaller, dto: SetApprovalDelegationDto) {
    const wrong = (field: string, message: string) =>
      AppError.of(HttpStatus.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR, message, { field });
    const [startsOn, endsOn] = [dayAt(dto.startsOn), dayAt(dto.endsOn)];
    for (const [field, day] of [['startsOn', startsOn] as const, ['endsOn', endsOn] as const])
      if (Number.isNaN(day.getTime()) || dayIn(day) !== dto[field]) throw wrong(field, 'Not a day');
    if (dto.endsOn < dto.startsOn || dto.endsOn < businessToday(this.now()))
      throw wrong('endsOn', 'It ends before it starts, or before today');
    if (dto.delegateId === me.userId) throw wrong('delegateId', 'Someone else');
    const [delegate] = await this.repo.people(me.scopeId, { ids: [dto.delegateId] });
    if (!delegate)
      throw AppError.of(HttpStatus.BAD_REQUEST, ERROR_CODES.NOT_FOUND, 'They are not here', {
        field: 'delegateId',
      });
    await this.repo.setDelegation(me.scopeId, {
      ...{ userId: me.userId, delegateId: delegate.id, startsOn, endsOn },
    });
    return this.delegation(me);
  }

  endDelegation(me: ApprovalCaller): Promise<void> {
    return this.repo.setDelegation(me.scopeId, { userId: me.userId, delegateId: null });
  }

  /** The person, then whoever they stand in for today. */
  private async identities(me: ApprovalCaller): Promise<Pick<Person, 'id' | 'roleId'>[]> {
    const handed = await this.repo.handedTo(
      me.scopeId,
      me.userId,
      dayAt(businessToday(this.now())),
    );
    const people = await this.repo.people(me.scopeId, { ids: [me.userId, ...handed] });
    const mine = people.find((p) => p.id === me.userId) ?? { id: me.userId, roleId: null };
    return [mine, ...people.filter((p) => p.id !== me.userId)];
  }

  /** Reads it, changes it and saves it; again when another did meanwhile. */
  private async change<T extends { next: ApprovalRequest }>(
    me: ApprovalCaller,
    id: string,
    change: (row: RequestRow) => T,
  ): Promise<T> {
    for (let i = 0; i < RETRIES; i += 1) {
      const row = await this.repo.request(id, me.scopeId);
      if (!row) throw notFound();
      let changed: T;
      try {
        changed = change(row);
      } catch (e) {
        throw e instanceof ApprovalError ? refused(e) : e;
      }
      if (await this.repo.save(id, row.version, changed.next)) return changed;
    }
    throw AppError.conflict(ERROR_CODES.CONFLICT, 'It changed meanwhile: open it again');
  }

  private async detail(
    r: RequestRow,
    me: ApprovalCaller,
    identities: readonly Pick<Person, 'id' | 'roleId'>[],
  ): Promise<ApprovalRequestDetailDto> {
    const approvers = r.steps.flatMap((s) => s.approvers.map(approverOf).filter((a) => a !== null));
    const [names, roles] = await Promise.all([
      this.repo.names([
        r.requesterId,
        ...approvers.filter((a) => a.type === 'user').map((a) => a.id),
        ...r.decisions.flatMap((d) => [d.actorId, d.onBehalfOf ?? '']),
      ]),
      this.repo.roleNames(
        r.scopeId,
        approvers.filter((a) => a.type === 'role').map((a) => a.id),
      ),
    ]);
    const person = (id: string | undefined) => {
      const name = id && names.get(id);
      return id && name ? { id, name } : null;
    };
    return {
      ...summary(r, names),
      details: r.details,
      page: r.subjectType
        ? (this.registry.kinds().get(r.subjectType)?.page(r.subjectId) ?? null)
        : null,
      steps: r.steps.map((s, i) => ({
        name: s.name,
        state: stateOf(r, i),
        required: s.required ?? 1,
        approvers: s.approvers
          .map(approverOf)
          .filter((a) => a !== null)
          .map((a) => ({ ...a, name: (a.type === 'user' ? names : roles).get(a.id) ?? null })),
        decisions: r.decisions
          .filter((d) => d.step === i)
          .map((d) => ({
            by: person(d.actorId),
            onBehalfOf: person(d.onBehalfOf),
            ...{ decision: d.decision, comment: d.comment ?? null, at: d.at },
          })),
      })),
      canDecide: eligibleAs(r, actorWith(identities)) !== null,
      canCancel: r.status === 'pending' && r.requesterId === me.userId,
    };
  }
}

const notFound = () => AppError.notFound(ERROR_CODES.NOT_FOUND, 'Request not found');

const actorWith = ([mine, ...handed]: readonly Pick<Person, 'id' | 'roleId'>[]): Actor => ({
  ...actorOf(mine!),
  actingFor: handed.map(actorOf),
});

/** Who asked, who decided on it, and who may be asked to on any of its steps. */
const onItsPath = (
  r: RequestRow,
  me: ApprovalCaller,
  identities: readonly Pick<Person, 'id' | 'roleId'>[],
): boolean =>
  r.requesterId === me.userId ||
  r.decisions.some((d) => d.actorId === me.userId || d.onBehalfOf === me.userId) ||
  r.steps.some((s) => {
    const approvers = s.approvers.map(approverOf).filter((a) => a !== null);
    return identities.some((p) => isApprover(approvers, p));
  });

const summary = (r: RequestRow, names: ReadonlyMap<string, string>): ApprovalRequestDto => {
  const name = names.get(r.requesterId);
  return {
    ...{ id: r.id, typeName: r.typeName, title: r.title, amount: r.amount, status: r.status },
    requester: name ? { id: r.requesterId, name } : null,
    stepName: r.status === 'pending' ? (r.steps[r.currentStep]?.name ?? null) : null,
    step: r.currentStep + 1,
    stepsCount: r.steps.length,
    ...{ createdAt: r.createdAt, closedAt: r.closedAt ?? null },
  };
};

function stateOf(r: RequestRow, i: number): ApprovalRequestStepDto['state'] {
  if (r.status === 'approved' || i < r.currentStep) return 'done';
  if (i === r.currentStep) {
    if (r.status === 'pending') return 'current';
    if (r.status === 'rejected') return 'rejected';
  }
  // It ended before it came to this one.
  return r.status === 'pending' ? 'waiting' : 'skipped';
}

function refused(e: ApprovalError): Error {
  switch (e.code) {
    case 'NOT_PENDING':
      return AppError.conflict(ERROR_CODES.APPROVAL_NOT_PENDING, 'It was decided already');
    case 'ALREADY_DECIDED':
      return AppError.conflict(ERROR_CODES.APPROVAL_ALREADY_DECIDED, 'You decided on it already');
    case 'SELF_APPROVAL':
      return AppError.forbidden(ERROR_CODES.APPROVAL_SELF, 'Nobody approves their own request');
    default:
      return AppError.forbidden(ERROR_CODES.APPROVAL_NOT_ALLOWED, 'It does not wait for you');
  }
}
