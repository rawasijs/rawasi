import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { ListQuery } from '@rawasi/nest-common';
import { JOB_QUEUE, type JobQueue } from '@rawasi/nest-jobs';
import { businessToday, paginated, pickLocalized } from '@rawasi/shared';
import { CLOCK, type Clock } from '../../common/clock';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { ENV, type Env } from '../../config/env';
// rawasi:feature audit
import { AUDIT, type IAuditTrail } from '../audit/interfaces/audit-trail.interface';
// rawasi:end audit
import { dayAt, dayIn, isExpired, newReference, newToken } from './common/link';
import type {
  AskForRecordDto,
  CreatePaymentLinkDto,
  MarkPaidDto,
  PaymentLinkDetailDto,
  PaymentLinkDto,
  PaymentLinksQueryDto,
  RefundPaymentLinkDto,
  SendPaymentLinkDto,
  SettleRefundDto,
} from './dto/payment-link.dto';
import {
  PAYMENT_LINKS_REPOSITORY,
  type IPaymentLinksRepository,
  type LinkRow,
} from './interfaces/payment-links.repository.interface';
import type {
  IPaymentLinksService,
  PaymentCaller,
} from './interfaces/payment-links.service.interface';
import { PAYMENT_LINK_PAID, SEND_PAYMENT_LINK } from './jobs/payment-links.jobs';
import { PaymentCheckoutService } from './payment-checkout.service';
import { PaymentGatewaysService } from './payment-gateways.service';
import { PaymentLinksRegistry } from './payment-links.registry';
import { leftOf, PaymentRefundsService } from './payment-refunds.service';
import { payUrl } from './urls';

/** How many of a link's pages are looked through for one paid twice. */
const ATTEMPTS_SHOWN = 50;

/**
 * What the team asks its customers for. A link's amount never changes: one asked wrongly is
 * cancelled and made again, so nobody pays an old price on a page opened before. One made for a
 * module's record is seen by who may see that record.
 */
@Injectable()
export class PaymentLinksService implements IPaymentLinksService {
  constructor(
    @Inject(PAYMENT_LINKS_REPOSITORY) private readonly repo: IPaymentLinksRepository,
    private readonly registry: PaymentLinksRegistry,
    private readonly gateways: PaymentGatewaysService,
    private readonly checkouts: PaymentCheckoutService,
    private readonly refunds: PaymentRefundsService,
    @Inject(JOB_QUEUE) private readonly jobs: JobQueue,
    @Inject(CLOCK) private readonly now: Clock,
    @Inject(ENV) private readonly env: Env,
    // rawasi:feature audit
    @Inject(AUDIT) private readonly audit: IAuditTrail,
    // rawasi:end audit
  ) {}

  async list(me: PaymentCaller, q: ListQuery<PaymentLinksQueryDto>) {
    const { rows, total } = await this.repo.page(
      me.scopeId,
      {
        ...{ search: q.search, status: q.status, without: this.unseen(me) },
        ...(q.subjectType && q.subjectId
          ? { subject: { type: q.subjectType, id: q.subjectId } }
          : {}),
      },
      { skip: (q.page - 1) * q.limit, take: q.limit },
    );
    return paginated(
      rows.map((r) => this.shown(r)),
      total,
      q.page,
      q.limit,
    );
  }

  async summary(me: PaymentCaller) {
    // The month as Riyadh has it: its first day begins there three hours before it does in UTC.
    const month = new Date(`${businessToday(this.now()).slice(0, 7)}-01T00:00:00+03:00`);
    const [totals, gateway] = await Promise.all([
      this.repo.summary(me.scopeId, month, this.unseen(me)),
      this.gateways.current(me.scopeId),
    ]);
    return { ...totals, online: gateway !== null };
  }

  async get(me: PaymentCaller, id: string): Promise<PaymentLinkDetailDto> {
    return this.detail(me, await this.found(me, id));
  }

  async create(me: PaymentCaller, dto: CreatePaymentLinkDto): Promise<PaymentLinkDetailDto> {
    if (dto.payBy && dto.payBy < businessToday(this.now()))
      throw AppError.of(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.VALIDATION_ERROR,
        'That day has gone by',
        { field: 'payBy' },
      );
    const link = await this.repo.create({
      ...{ scopeId: me.scopeId, createdById: me.userId },
      ...{ subjectType: null, subjectId: null, openOf: null },
      ...{ reference: newReference(), token: newToken() },
      payerName: dto.payerName,
      payerPhone: dto.payerPhone ?? null,
      payerEmail: dto.payerEmail?.toLowerCase() ?? null,
      description: dto.description,
      amount: dto.amount,
      payBy: dto.payBy ? dayAt(dto.payBy) : null,
    });
    if (!link) throw AppError.conflict(ERROR_CODES.CONFLICT, 'Try again');
    // rawasi:feature audit
    await this.record(me, 'created', null, link);
    // rawasi:end audit
    return this.detail(me, link);
  }

  async askForRecord(me: PaymentCaller, dto: AskForRecordDto): Promise<PaymentLinkDetailDto> {
    const kind = this.registry.kinds().get(dto.subjectType);
    if (!kind) throw notFound();
    if (!me.can(kind.permission))
      throw AppError.forbidden(ERROR_CODES.FORBIDDEN, 'You may not see this record');
    const { link, made } = await this.registry.askedFor({
      ...{ scopeId: me.scopeId, kind: dto.subjectType, subjectId: dto.subjectId },
      createdById: me.userId,
    });
    if (!link)
      throw AppError.conflict(ERROR_CODES.PAYMENT_LINK_NOTHING, 'There is nothing to pay for it');
    // rawasi:feature audit
    if (made) await this.record(me, 'created', null, link);
    // rawasi:end audit
    return made ? this.detail(me, link) : this.get(me, link.id);
  }

  async send(me: PaymentCaller, id: string, dto: SendPaymentLinkDto): Promise<void> {
    const link = await this.pending(me, id);
    const missing = dto.channels.find((c) => !(c === 'email' ? link.payerEmail : link.payerPhone));
    if (missing)
      throw AppError.of(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.VALIDATION_ERROR,
        'Its payer has no such address',
        { field: 'channels', meta: { channel: missing } },
      );
    await this.jobs.enqueue(SEND_PAYMENT_LINK, { linkId: link.id, channels: dto.channels });
  }

  async markPaid(me: PaymentCaller, id: string, dto: MarkPaidDto): Promise<PaymentLinkDetailDto> {
    const link = await this.found(me, id);
    if ((await this.repo.pay(link.id, { via: 'manual', note: dto.note }, this.now())) !== 'paid')
      throw notPending();
    await this.jobs.enqueue(PAYMENT_LINK_PAID, { linkId: link.id });
    // rawasi:feature audit
    await this.record(me, 'updated', link, await this.found(me, id));
    // rawasi:end audit
    return this.get(me, id);
  }

  async check(me: PaymentCaller, id: string): Promise<PaymentLinkDetailDto> {
    await this.checkouts.ask(await this.found(me, id));
    return this.get(me, id);
  }

  async cancel(me: PaymentCaller, id: string): Promise<PaymentLinkDetailDto> {
    const link = await this.found(me, id);
    if (!(await this.repo.cancel(link.id))) throw notPending();
    // rawasi:feature audit
    await this.record(me, 'updated', link, await this.found(me, id));
    // rawasi:end audit
    return this.get(me, id);
  }

  async refund(me: PaymentCaller, id: string, dto: RefundPaymentLinkDto) {
    const link = await this.found(me, id);
    await this.refunds.ask(link, { ...dto, requestedById: me.userId });
    // rawasi:feature audit
    await this.audit.record({
      ...{ entityType: 'payment-links', entityId: id, action: 'custom' },
      description: `refund-asked: ${link.reference}`,
      ...(me.scopeId === 'default' ? {} : { scopeId: me.scopeId }),
    });
    // rawasi:end audit
    return this.get(me, id);
  }

  async sendRefund(me: PaymentCaller, id: string, refundId: string) {
    await this.refunds.sendAgain(await this.found(me, id), refundId);
    return this.get(me, id);
  }

  async settleRefund(me: PaymentCaller, id: string, refundId: string, dto: SettleRefundDto) {
    const link = await this.found(me, id);
    await this.refunds.settle(link, refundId, dto.outcome);
    // rawasi:feature audit
    await this.record(me, 'updated', link, await this.found(me, id));
    // rawasi:end audit
    return this.get(me, id);
  }

  /** The kinds of records this person may not see, their links left out with them. */
  private unseen(me: PaymentCaller): string[] {
    return [...this.registry.kinds()].filter(([, k]) => !me.can(k.permission)).map(([key]) => key);
  }

  private async found(me: PaymentCaller, id: string): Promise<LinkRow> {
    const link = await this.repo.find(me.scopeId, id);
    if (!link || (link.subjectType && this.unseen(me).includes(link.subjectType))) throw notFound();
    return link;
  }
  private async pending(me: PaymentCaller, id: string): Promise<LinkRow> {
    const link = await this.found(me, id);
    if (link.status !== 'pending' || isExpired(link, this.now())) throw notPending();
    return link;
  }

  private shown(link: LinkRow): PaymentLinkDto {
    return {
      id: link.id,
      reference: link.reference,
      url: payUrl(this.env, link.token),
      payerName: link.payerName,
      payerPhone: link.payerPhone,
      payerEmail: link.payerEmail,
      description: link.description,
      amount: link.amount,
      refundedAmount: link.refundedAmount,
      status: link.status,
      payBy: link.payBy && dayIn(link.payBy),
      expired: isExpired(link, this.now()),
      paidAt: link.paidAt,
      paidVia: link.paidVia,
      createdAt: link.createdAt,
    };
  }

  private async detail(me: PaymentCaller, link: LinkRow): Promise<PaymentLinkDetailDto> {
    const [refunds, attempts] = await Promise.all([
      this.repo.refunds(link.id),
      this.repo.attempts(link.id, ATTEMPTS_SHOWN),
    ]);
    const kind = link.subjectType ? this.registry.kinds().get(link.subjectType) : undefined;
    return {
      ...this.shown(link),
      paidNote: link.paidNote,
      provider: link.provider,
      providerPaymentId: link.providerPaymentId,
      refundable: link.status === 'paid' ? leftOf(link, refunds) : 0,
      refunds: refunds.map(({ linkId: _, ...r }) => r),
      extra: attempts
        .filter((a) => a.status === 'extra')
        .map(({ provider, providerPaymentId }) => ({ provider, providerPaymentId })),
      record:
        kind && link.subjectId
          ? { label: pickLocalized(kind.label, me.locale), page: kind.page(link.subjectId) }
          : null,
      createdBy: link.createdBy,
    };
  }
  // rawasi:feature audit

  private record(
    me: PaymentCaller,
    action: 'created' | 'updated',
    before: LinkRow | null,
    after: LinkRow,
  ) {
    return this.audit.record({
      ...{ entityType: 'payment-links', entityId: after.id, action, description: after.reference },
      ...{ before: before && logged(before), after: logged(after) },
      ...(me.scopeId === 'default' ? {} : { scopeId: me.scopeId }),
    });
  }
  // rawasi:end audit
}
// rawasi:feature audit

/** A link in the log: without what opens it, and the gateway's ids. */
const logged = ({ token: _t, providerReference: _r, createdBy: _c, ...link }: LinkRow) => link;
// rawasi:end audit

const notFound = () => AppError.notFound(ERROR_CODES.NOT_FOUND, 'No such payment link');
const notPending = () =>
  AppError.conflict(ERROR_CODES.PAYMENT_LINK_NOT_PENDING, 'It does not wait to be paid');
