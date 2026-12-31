import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { JOB_QUEUE, type JobQueue } from '@rawasi/nest-jobs';
import { PaymentError } from '@rawasi/payments';
import { CLOCK, type Clock } from '../../common/clock';
import { AppError, ERROR_CODES } from '../../common/error-codes';
// rawasi:feature approvals
import { APPROVALS, type IApprovals } from '../approvals/interfaces/approvals.interface';
// rawasi:end approvals
import { REFUND_UNSURE, type RefundStatus } from './common/link';
import {
  PAYMENT_LINKS_REPOSITORY,
  type IPaymentLinksRepository,
  type LinkRow,
  type RefundRow,
} from './interfaces/payment-links.repository.interface';
import { PAYMENT_REFUNDED } from './jobs/payment-links.jobs';
import { PaymentGatewaysService } from './payment-gateways.service';
// rawasi:feature approvals

/** What a refund is among the kinds of records that may need an approval. */
export const REFUND_APPROVAL = 'payment-refunds';
// rawasi:end approvals

/**
 * Money given back, through the gateway that took it (a transfer or cash: only written down). Its
 * amount is held from the moment it is asked for, so no two together pass what was paid, and one
 * whose answer was lost is never sent again by itself: a person says what the gateway made of it.
 */
@Injectable()
export class PaymentRefundsService {
  private readonly logger = new Logger(PaymentRefundsService.name);

  constructor(
    @Inject(PAYMENT_LINKS_REPOSITORY) private readonly repo: IPaymentLinksRepository,
    private readonly gateways: PaymentGatewaysService,
    @Inject(JOB_QUEUE) private readonly jobs: JobQueue,
    @Inject(CLOCK) private readonly now: Clock,
    // rawasi:feature approvals
    @Inject(APPROVALS) private readonly approvals: IApprovals,
    // rawasi:end approvals
  ) {}
  // rawasi:feature approvals

  onModuleInit(): void {
    this.approvals.kind(REFUND_APPROVAL, {
      label: { ar: 'استرجاع مبلغ مدفوع', en: 'Giving back a payment' },
      hasAmount: true,
      page: (subjectId) => `/payment-links/${subjectId.split(':')[0]}`,
      approved: async ({ subjectId }) => {
        const refund = await this.repo.refund(subjectId.split(':')[1] ?? '');
        if (refund) await this.send(refund, ['waiting']);
      },
      rejected: async ({ subjectId }) => {
        await this.repo.moveRefund(subjectId.split(':')[1] ?? '', ['waiting'], 'refused', {
          at: this.now(),
        });
      },
    });
  }
  // rawasi:end approvals

  /** Asked for, and sent at once unless others are to agree to it first. */
  async ask(
    link: LinkRow,
    r: { amount?: number; reason: string; requestedById: string },
  ): Promise<void> {
    const amount = r.amount ?? (await this.left(link));
    const refund =
      amount > 0
        ? await this.repo.addRefund(link.id, {
            ...{ amount, reason: r.reason, requestedById: r.requestedById },
          })
        : null;
    if (!refund)
      throw AppError.conflict(
        ERROR_CODES.PAYMENT_NOT_REFUNDABLE,
        'Only what was paid is given back, and never more than is left of it',
      );
    // rawasi:feature approvals
    try {
      const asked = await this.approvals.ask({
        ...{ scopeId: link.scopeId, kind: REFUND_APPROVAL, amount },
        subjectId: `${link.id}:${refund.id}`,
        requesterId: r.requestedById,
        title: `${link.reference}: ${link.description}`.slice(0, 200),
        details: r.reason,
      });
      if (asked) return;
    } catch (e) {
      // Nobody could agree to it: it was never asked for.
      await this.repo.dropRefund(refund.id);
      throw e;
    }
    // rawasi:end approvals
    await this.send(refund, ['waiting']);
  }

  /** One the gateway never got, sent again: by the same number, so it is made once. */
  async sendAgain(link: LinkRow, id: string): Promise<void> {
    const refund = await this.found(link, id);
    if (refund.status !== 'unsent') throw settled();
    await this.send(refund, ['unsent']);
  }

  /** What the gateway's dashboard says of one whose answer was lost. */
  async settle(link: LinkRow, id: string, outcome: 'done' | 'failed'): Promise<void> {
    const refund = await this.found(link, id);
    if (!(await this.repo.moveRefund(refund.id, REFUND_UNSURE, outcome, { at: this.now() })))
      throw settled();
    if (outcome === 'done') await this.jobs.enqueue(PAYMENT_REFUNDED, { refundId: refund.id });
  }

  /** What may still be given back. */
  async left(link: LinkRow): Promise<number> {
    if (link.status !== 'paid') return 0;
    return leftOf(link, await this.repo.refunds(link.id));
  }

  private async send(refund: RefundRow, from: RefundStatus[]): Promise<void> {
    // Whoever takes it first sends it: a job run twice sends it once.
    if (!(await this.repo.moveRefund(refund.id, from, 'sending'))) return;
    const link = await this.repo.byId(refund.linkId);
    if (!link) return;
    const { to, problem } = await this.give(link, refund);
    await this.repo.moveRefund(refund.id, ['sending'], to, {
      problem,
      ...(to === 'done' || to === 'failed' ? { at: this.now() } : {}),
    });
    if (to === 'done') await this.jobs.enqueue(PAYMENT_REFUNDED, { refundId: refund.id });
  }

  private async give(
    link: LinkRow,
    refund: RefundRow,
  ): Promise<{ to: RefundStatus; problem?: string }> {
    if (link.paidVia !== 'gateway') return { to: 'done' };
    const gateway = await this.gateways.named(link.scopeId, link.provider ?? '');
    if (!gateway) return { to: 'failed', problem: 'The gateway that took it is not kept any more' };
    try {
      await gateway.refund({
        reference: link.providerReference ?? {},
        amount: refund.amount,
        refundReference: refund.id,
      });
      return { to: 'done' };
    } catch (e) {
      if (!(e instanceof PaymentError)) {
        // Anything else may have come after it was sent.
        this.logger.error(`Refund ${refund.id}: ${e instanceof Error ? e.message : String(e)}`);
        return { to: 'unknown' };
      }
      this.logger.warn(`Refund of ${link.reference} at ${e.provider}: ${e.code}`);
      if (e.code === 'REFUND_OUTCOME_UNKNOWN') return { to: 'unknown', problem: e.reason };
      return { to: e.retriable ? 'unsent' : 'failed', problem: e.reason };
    }
  }

  private async found(link: LinkRow, id: string): Promise<RefundRow> {
    const refund = await this.repo.refund(id);
    if (refund?.linkId !== link.id)
      throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'No such refund');
    return refund;
  }
}

/** What is left of a link once every refund that holds some of it is taken off. */
export const leftOf = (link: Pick<LinkRow, 'amount'>, refunds: readonly RefundRow[]): number =>
  link.amount -
  refunds
    .filter((r) => r.status !== 'failed' && r.status !== 'refused')
    .reduce((sum, r) => sum + r.amount, 0);

const settled = () =>
  AppError.of(
    HttpStatus.CONFLICT,
    ERROR_CODES.PAYMENT_REFUND_SETTLED,
    'It is not in question any more',
  );
