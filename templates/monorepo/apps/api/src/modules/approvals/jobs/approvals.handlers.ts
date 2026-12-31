import { Inject, Injectable } from '@nestjs/common';
import { HandlesJob, type JobHandler } from '@rawasi/nest-jobs';
import { Notifier } from '@rawasi/notify';
import { businessToday, formatMoney, isLocale, type Locale } from '@rawasi/shared';
import { CLOCK, type Clock } from '../../../common/clock';
import { ENV, type Env } from '../../../config/env';
import { TEMPLATES } from '../../../notify/templates';
import { ApprovalsRegistry } from '../approvals.registry';
import { approverOf, isApprover, type Person } from '../common/path';
// rawasi:feature webhooks
import { WEBHOOKS, type IWebhooks } from '../../webhooks/interfaces/webhooks.interface';
// rawasi:end webhooks
import {
  APPROVALS_REPOSITORY,
  type IApprovalsRepository,
  type RequestRow,
} from '../interfaces/approvals.repository.interface';
import {
  APPROVAL_CLOSED,
  APPROVAL_TURN,
  APPROVALS_WAITING,
  type ApprovalClosedData,
  type ApprovalTurnData,
} from './approvals.jobs';

const PAGE = 100;
const STATES = {
  approved: { ar: 'وُوفق عليه', en: 'Approved' },
  rejected: { ar: 'رُفض', en: 'Refused' },
} as const;

/** Whom a pending request waits for: those who may decide on its step, or who stands in for them. */
@Injectable()
export class ApprovalWaiters {
  constructor(
    @Inject(APPROVALS_REPOSITORY) private readonly repo: IApprovalsRepository,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  async of(r: RequestRow): Promise<Person[]> {
    const step = r.status === 'pending' ? r.steps[r.currentStep] : undefined;
    if (!step) return [];
    const approvers = step.approvers.map(approverOf).filter((a) => a !== null);
    const done = new Set([
      r.requesterId,
      ...r.decisions
        .filter((d) => d.step === r.currentStep)
        .flatMap((d) => [d.actorId, ...(d.onBehalfOf ? [d.onBehalfOf] : [])]),
    ]);
    const people = (await this.repo.people(r.scopeId, { approvers })).filter(
      (p) => !done.has(p.id) && isApprover(approvers, p),
    );
    const today = new Date(`${businessToday(this.now())}T00:00:00.000Z`);
    const away = await this.repo.delegates(
      r.scopeId,
      people.map((p) => p.id),
      today,
    );
    const standIns = [...away.values()].filter((id) => !done.has(id));
    const more = standIns.length ? await this.repo.people(r.scopeId, { ids: standIns }) : [];
    return [...new Map([...people, ...more].map((p) => [p.id, p])).values()];
  }
}

const localeOf = (p: Person): Locale => (isLocale(p.locale) ? p.locale : 'ar');

@Injectable()
@HandlesJob(APPROVAL_TURN)
export class ApprovalTurnHandler implements JobHandler<ApprovalTurnData> {
  constructor(
    @Inject(APPROVALS_REPOSITORY) private readonly repo: IApprovalsRepository,
    private readonly waiters: ApprovalWaiters,
    private readonly notifier: Notifier,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async handle({ requestId, step }: ApprovalTurnData): Promise<void> {
    const request = await this.repo.request(requestId);
    if (!request || request.status !== 'pending' || request.currentStep !== step) return;
    const names = await this.repo.names([request.requesterId]);
    for (const person of await this.waiters.of(request)) {
      const locale = localeOf(person);
      await this.notifier.notify({
        templateKey: TEMPLATES.approvalTurn.key,
        recipient: { userId: person.id, email: person.email, locale },
        vars: {
          app: this.env.APP_NAME,
          ...{ title: request.title, type: request.typeName, requestId },
          requester: names.get(request.requesterId) ?? '—',
          amount: request.amount === null ? '—' : formatMoney(request.amount, locale),
          link: linkOf(this.env, `/approvals/${requestId}`),
        },
        subject: { type: 'approvals', id: requestId },
      });
    }
  }
}

/**
 * What waited for the decision goes on, then whoever asked is told. The record's own part comes
 * first and is tried again until it is done: it bears being run twice, a message does not.
 */
@Injectable()
@HandlesJob(APPROVAL_CLOSED)
export class ApprovalClosedHandler implements JobHandler<ApprovalClosedData> {
  constructor(
    @Inject(APPROVALS_REPOSITORY) private readonly repo: IApprovalsRepository,
    private readonly registry: ApprovalsRegistry,
    private readonly notifier: Notifier,
    @Inject(ENV) private readonly env: Env,
    // rawasi:feature webhooks
    @Inject(WEBHOOKS) private readonly webhooks: IWebhooks,
    // rawasi:end webhooks
  ) {}
  // rawasi:feature webhooks

  onModuleInit(): void {
    this.webhooks.kind('approvals', {
      approved: { ar: 'وُوفق على طلب', en: 'Request approved' },
      rejected: { ar: 'رُفض طلب', en: 'Request refused' },
    });
  }
  // rawasi:end webhooks

  async handle({ requestId }: ApprovalClosedData): Promise<void> {
    const r = await this.repo.request(requestId);
    if (!r || r.status === 'pending') return;
    const kind = r.subjectType ? this.registry.kinds().get(r.subjectType) : undefined;
    if (kind) {
      const subject = {
        ...{ scopeId: r.scopeId, subjectId: r.subjectId, requestId },
        requesterId: r.requesterId || null,
      };
      await (r.status === 'approved' ? kind.approved(subject) : kind.rejected(subject));
    }
    // Whoever withdrew it knows.
    if (r.status === 'cancelled') return;
    // rawasi:feature webhooks
    await this.webhooks.happened('approvals', r.status, {
      ...{ scopeId: r.scopeId, once: requestId },
      data: {
        ...{ id: requestId, type: r.typeName, amount: r.amount },
        ...{ subjectType: r.subjectType, subjectId: r.subjectId },
      },
    });
    // rawasi:end webhooks
    const [person] = r.requesterId
      ? await this.repo.people(r.scopeId, { ids: [r.requesterId] })
      : [];
    if (!person) return;
    const locale = localeOf(person);
    await this.notifier.notify({
      templateKey: TEMPLATES.approvalClosed.key,
      recipient: { userId: person.id, email: person.email, locale },
      vars: {
        app: this.env.APP_NAME,
        ...{ title: r.title, requestId },
        state: STATES[r.status][locale],
        comment: r.decisions.at(-1)?.comment ?? '',
        link: linkOf(this.env, `/approvals/${requestId}`),
      },
      subject: { type: 'approvals', id: requestId },
    });
  }
}

/** One notice a person, with how many wait for them: nobody with nothing to decide is told. */
@Injectable()
@HandlesJob(APPROVALS_WAITING)
export class ApprovalsWaitingHandler implements JobHandler<Record<string, never>> {
  constructor(
    @Inject(APPROVALS_REPOSITORY) private readonly repo: IApprovalsRepository,
    private readonly waiters: ApprovalWaiters,
    private readonly notifier: Notifier,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async handle(): Promise<void> {
    for (const scopeId of await this.repo.scopesWaiting()) {
      const waiting = new Map<string, { person: Person; count: number }>();
      for (let skip = 0; ; skip += PAGE) {
        const { rows } = await this.repo.requests(
          { scopeId, status: 'pending' },
          { skip, take: PAGE, oldestFirst: true },
        );
        for (const request of rows)
          for (const person of await this.waiters.of(request)) {
            const one = waiting.get(person.id) ?? { person, count: 0 };
            waiting.set(person.id, { person, count: one.count + 1 });
          }
        if (rows.length < PAGE) break;
      }
      for (const { person, count } of waiting.values())
        await this.notifier.notify({
          templateKey: TEMPLATES.approvalsWaiting.key,
          recipient: { userId: person.id, email: person.email, locale: localeOf(person) },
          vars: {
            app: this.env.APP_NAME,
            count,
            link: linkOf(this.env, '/approvals?scope=waiting'),
          },
        });
    }
  }
}

const linkOf = (env: Env, page: string) => `${env.APP_URL.replace(/\/+$/, '')}${page}`;
