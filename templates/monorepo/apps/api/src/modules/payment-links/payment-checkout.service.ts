import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { JOB_QUEUE, type JobQueue } from '@rawasi/nest-jobs';
import {
  amountMatches,
  PaymentError,
  type PaymentEvent,
  type WebhookHeaders,
} from '@rawasi/payments';
import { CLOCK, type Clock } from '../../common/clock';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { ENV, type Env } from '../../config/env';
import { dayIn, isExpired, namesOf } from './common/link';
import type { PayCheckoutDto, PayPageDto } from './dto/payment-link.dto';
import {
  PAYMENT_LINKS_REPOSITORY,
  type AttemptRow,
  type IPaymentLinksRepository,
  type LinkRow,
} from './interfaces/payment-links.repository.interface';
import {
  CHECK_AFTER_MS,
  CHECK_PAYMENT,
  PAYMENT_LINK_PAID,
  PAYMENT_PAID_TWICE,
} from './jobs/payment-links.jobs';
import { PaymentGatewaysService } from './payment-gateways.service';
import { payUrl, webhookUrl } from './urls';

/** How many of a link's latest pages the gateway is asked about at once. */
const ASKED = 3;

/**
 * Paying from a link: the payer is sent to the gateway's page, and the link is paid on the
 * gateway's word alone: asked when the payer comes back and a while after, told by its webhook. The
 * payer's return proves nothing.
 */
@Injectable()
export class PaymentCheckoutService {
  private readonly logger = new Logger(PaymentCheckoutService.name);

  constructor(
    @Inject(PAYMENT_LINKS_REPOSITORY) private readonly repo: IPaymentLinksRepository,
    private readonly gateways: PaymentGatewaysService,
    @Inject(JOB_QUEUE) private readonly jobs: JobQueue,
    @Inject(CLOCK) private readonly now: Clock,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async view(token: string): Promise<PayPageDto> {
    return this.shown(await this.found(token));
  }

  /** A page of the gateway for it. */
  async checkout(token: string): Promise<PayCheckoutDto> {
    const link = await this.found(token);
    if (link.status !== 'pending')
      throw AppError.conflict(ERROR_CODES.PAYMENT_LINK_NOT_PENDING, 'It does not wait to be paid');
    if (isExpired(link, this.now()))
      throw AppError.conflict(ERROR_CODES.PAYMENT_LINK_EXPIRED, 'Its last day has gone by');
    const gateway = await this.gateways.current(link.scopeId);
    if (!gateway)
      throw AppError.of(
        HttpStatus.SERVICE_UNAVAILABLE,
        ERROR_CODES.PAYMENT_GATEWAY_OFF,
        'Online payment is not set up',
      );
    const webhook = webhookUrl(this.env, link.scopeId);
    try {
      const session = await gateway.createPayment({
        amount: link.amount,
        orderReference: link.reference,
        description: link.description,
        returnUrl: `${payUrl(this.env, token)}?back=1`,
        // A gateway refuses an address it cannot reach.
        ...(webhook.startsWith('https:') ? { webhookUrl: webhook } : {}),
        locale: 'ar',
        customer: {
          ...namesOf(link.payerName),
          ...(link.payerEmail ? { email: link.payerEmail } : {}),
          ...(link.payerPhone ? { phone: link.payerPhone } : {}),
        },
      });
      // Every gateway offered here has a page of its own (common/providers.ts).
      if (!session.redirectUrl)
        throw new PaymentError('PAYMENT_PROVIDER_ERROR', gateway.provider, 'no page to pay on');
      const attemptId = await this.repo.addAttempt({
        linkId: link.id,
        provider: gateway.provider,
        providerPaymentId: session.id,
        reference: session.reference,
      });
      for (const delayMs of CHECK_AFTER_MS)
        await this.jobs.enqueue(CHECK_PAYMENT, { attemptId }, { delayMs });
      return { redirectUrl: session.redirectUrl };
    } catch (e) {
      if (!(e instanceof PaymentError)) throw e;
      this.logger.warn(`Checkout of ${link.reference} refused by ${e.provider}: ${e.code}`);
      throw AppError.of(
        HttpStatus.BAD_GATEWAY,
        ERROR_CODES.PAYMENT_GATEWAY_FAILED,
        'The payment gateway did not take it: try again in a moment',
      );
    }
  }

  /** The payer is back from the gateway: it is asked, and the link answered as it is. */
  async confirm(token: string): Promise<PayPageDto> {
    const link = await this.found(token);
    await this.ask(link);
    return this.view(token);
  }

  /** Asks the gateway about a link's latest pages, whoever wants to know. */
  async ask(link: LinkRow): Promise<void> {
    if (link.status !== 'pending' && link.status !== 'cancelled') return;
    for (const attempt of await this.repo.attempts(link.id, ASKED)) {
      try {
        await this.check(link, attempt);
      } catch (e) {
        if (!(e instanceof PaymentError)) throw e;
        // The webhook will say it, or it is asked again: nothing is assumed.
        this.logger.warn(`Lookup of ${link.reference} failed at ${e.provider}: ${e.code}`);
      }
    }
  }

  /** One page of the gateway, asked about where it was opened. */
  async check(link: LinkRow, attempt: AttemptRow): Promise<void> {
    if (attempt.status !== 'open') return;
    const gateway = await this.gateways.named(link.scopeId, attempt.provider);
    if (gateway)
      await this.settle(
        link,
        attempt,
        await gateway.lookup(attempt.providerPaymentId, attempt.reference),
      );
  }

  /** A gateway's own word, its body exactly as it came: false when it is not from one of theirs. */
  async webhook(scopeId: string, body: Buffer | string, headers: WebhookHeaders): Promise<boolean> {
    for (const gateway of await this.gateways.all(scopeId)) {
      const event = await gateway.verifyWebhook(body, headers).catch((e: unknown) => {
        if (!(e instanceof PaymentError)) throw e;
        this.logger.warn(`A webhook was not checked at ${e.provider}: ${e.code}`);
        // Asked to send it again when the gateway could not be asked about it.
        if (e.retriable) throw unanswered();
        return null;
      });
      if (!event) continue;
      // One of the same account made elsewhere is not ours to act on.
      const attempt = event.paymentId
        ? await this.repo.attemptOf(scopeId, gateway.provider, event.paymentId)
        : null;
      const link = attempt && (await this.repo.byId(attempt.linkId));
      if (link) await this.settle(link, attempt, event);
      return true;
    }
    return false;
  }

  /** Paid on an event that says the money was taken, for the amount asked: once. */
  private async settle(link: LinkRow, attempt: AttemptRow, event: PaymentEvent): Promise<void> {
    if (event.outcome !== 'succeeded') return;
    if (!amountMatches(event, { amount: link.amount })) {
      this.logger.error(
        `${link.reference}: ${attempt.provider} took ${event.amount ?? '?'} ${event.currency ?? ''}, not ${link.amount} SAR: not counted as paid`,
      );
      return;
    }
    const outcome = await this.repo.pay(
      link.id,
      {
        ...{ via: 'gateway', attemptId: attempt.id, provider: attempt.provider },
        providerPaymentId: attempt.providerPaymentId,
        reference: { ...attempt.reference, ...event.reference },
      },
      this.now(),
    );
    if (outcome === 'paid') await this.jobs.enqueue(PAYMENT_LINK_PAID, { linkId: link.id });
    if (outcome === 'extra') await this.jobs.enqueue(PAYMENT_PAID_TWICE, { attemptId: attempt.id });
  }

  private async found(token: string): Promise<LinkRow> {
    const link = await this.repo.byToken(token);
    if (!link) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'No such payment link');
    return link;
  }

  private async shown(link: LinkRow): Promise<PayPageDto> {
    return {
      reference: link.reference,
      seller: (await this.repo.scopeName(link.scopeId)) ?? this.env.APP_NAME,
      payerName: link.payerName,
      description: link.description,
      amount: link.amount,
      refundedAmount: link.refundedAmount,
      status: link.status,
      payBy: link.payBy && dayIn(link.payBy),
      expired: isExpired(link, this.now()),
      paidAt: link.paidAt,
      online: (await this.gateways.current(link.scopeId)) !== null,
    };
  }
}

const unanswered = () =>
  AppError.of(
    HttpStatus.SERVICE_UNAVAILABLE,
    ERROR_CODES.PAYMENT_GATEWAY_FAILED,
    'The payment gateway did not answer',
  );
