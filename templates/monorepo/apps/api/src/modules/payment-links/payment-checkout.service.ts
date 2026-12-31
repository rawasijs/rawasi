import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { JOB_QUEUE, type JobQueue } from '@rawasi/nest-jobs';
import {
  amountMatches,
  PaymentError,
  type PaymentEvent,
  type PaymentWidget,
  type WebhookHeaders,
} from '@rawasi/payments';
import { CLOCK, type Clock } from '../../common/clock';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { ENV, type Env } from '../../config/env';
import type { CardForm } from './card-page';
import { dayIn, isExpired, namesOf } from './common/link';
import { isSplit, needsOf, type PayerDetail, type ProviderValues } from './common/providers';
import type { PayCheckoutDto, PayPageDto, StartCheckoutDto } from './dto/payment-link.dto';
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
import { cardPageUrl, payUrl, webhookUrl } from './urls';

/** How many of a link's latest pages the gateway is asked about at once. */
const ASKED = 3;
/** How long HyperPay keeps a card form open. */
const FORM_GOOD_MS = 30 * 60_000;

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
  async checkout(token: string, dto: StartCheckoutDto = {}): Promise<PayCheckoutDto> {
    const link = await this.found(token);
    if (link.status !== 'pending')
      throw AppError.conflict(ERROR_CODES.PAYMENT_LINK_NOT_PENDING, 'It does not wait to be paid');
    if (isExpired(link, this.now()))
      throw AppError.conflict(ERROR_CODES.PAYMENT_LINK_EXPIRED, 'Its last day has gone by');
    const way = dto.way ?? (await this.gateways.ways(link.scopeId))[0];
    const through = way && (await this.gateways.forWay(link.scopeId, way));
    if (!through)
      throw AppError.of(
        HttpStatus.SERVICE_UNAVAILABLE,
        ERROR_CODES.PAYMENT_GATEWAY_OFF,
        'Online payment is not set up',
      );
    const { gateway, values } = through;
    const payer = payerOf(link, dto);
    const missing = needsOf(way).filter((detail) => !payer[detail]);
    if (missing.length)
      throw new AppError(
        HttpStatus.BAD_REQUEST,
        missing.map((field) => ({
          ...{ code: ERROR_CODES.VALIDATION_ERROR, field, message: 'This way of paying needs it' },
        })),
      );
    const webhook = webhookUrl(this.env, link.scopeId);
    try {
      const session = await gateway.createPayment({
        amount: link.amount,
        orderReference: link.reference,
        description: link.description,
        returnUrl: this.back(token),
        // A gateway refuses an address it cannot reach.
        ...(webhook.startsWith('https:') ? { webhookUrl: webhook } : {}),
        locale: 'ar',
        customer: {
          ...namesOf(link.payerName),
          ...(payer.email ? { email: payer.email } : {}),
          ...(payer.phone ? { phone: payer.phone } : {}),
        },
        ...(way === 'mada' || way === 'card' ? { method: way } : {}),
        ...(isSplit(way) ? await this.toSplit(link, payer, values) : {}),
      });
      const { widget } = session;
      if (!session.redirectUrl && !widget)
        throw new PaymentError('PAYMENT_PROVIDER_ERROR', gateway.provider, 'no page to pay on');
      const attemptId = await this.repo.addAttempt({
        linkId: link.id,
        provider: gateway.provider,
        providerPaymentId: session.id,
        reference: { ...session.reference, ...(widget ? kept(widget) : {}) },
      });
      for (const delayMs of CHECK_AFTER_MS)
        await this.jobs.enqueue(CHECK_PAYMENT, { attemptId }, { delayMs });
      // HyperPay has no page of its own: its form is on one of ours.
      return {
        redirectUrl: session.redirectUrl ?? cardPageUrl(this.env, token, attemptId),
      };
    } catch (e) {
      if (!(e instanceof PaymentError)) throw e;
      this.logger.warn(`Checkout of ${link.reference} refused by ${e.provider}: ${e.code}`);
      // It is not theirs to split for this payer, today: the other ways are open.
      if (e.code === 'PAYMENT_DECLINED')
        throw AppError.conflict(ERROR_CODES.PAYMENT_WAY_DECLINED, 'Declined: pay another way');
      throw AppError.of(
        HttpStatus.BAD_GATEWAY,
        ERROR_CODES.PAYMENT_GATEWAY_FAILED,
        'The payment gateway did not take it: try again in a moment',
      );
    }
  }

  /** What the page with the gateway's card form shows; null when that form is no longer good. */
  async cardForm(token: string, attemptId: string): Promise<CardForm | null> {
    const link = await this.found(token);
    const attempt = await this.repo.attempt(attemptId);
    if (attempt?.linkId !== link.id || attempt.status !== 'open' || link.status !== 'pending')
      return null;
    if (this.now().getTime() - attempt.createdAt.getTime() > FORM_GOOD_MS) return null;
    const { scriptUrl, integrity, brands } = attempt.reference;
    if (!scriptUrl || !brands) return null;
    return {
      ...{ scriptUrl, integrity: integrity || null, brands, returnUrl: this.back(token) },
      ...{ amount: link.amount, description: link.description, seller: await this.seller(link) },
    };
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

  /** What those that split a payment ask to know first. */
  private async toSplit(link: LinkRow, payer: Payer, values: Readonly<ProviderValues>) {
    const history = await this.repo.payerHistory(link);
    return {
      items: [
        {
          ...{ reference: link.reference, name: link.description, quantity: 1 },
          unitAmount: link.amount,
          ...(values.category ? { category: values.category } : {}),
        },
      ],
      ...(payer.city
        ? {
            shipping: {
              ...{ city: payer.city, country: 'SA' },
              ...{ street1: payer.street, postcode: payer.postcode },
            },
          }
        : {}),
      history: {
        ...{ registeredAt: history.since.toISOString(), paidOrders: history.paid },
        ...(history.firstPaidAt ? { firstPaidAt: history.firstPaidAt.toISOString() } : {}),
        ...(history.lastPaidAt ? { lastPaidAt: history.lastPaidAt.toISOString() } : {}),
      },
    };
  }

  private back(token: string): string {
    return `${payUrl(this.env, token)}?back=1`;
  }

  private async seller(link: LinkRow): Promise<string> {
    return (await this.repo.scopeName(link.scopeId)) ?? this.env.APP_NAME;
  }

  private async found(token: string): Promise<LinkRow> {
    const link = await this.repo.byToken(token);
    if (!link) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'No such payment link');
    return link;
  }

  private async shown(link: LinkRow): Promise<PayPageDto> {
    const payer = payerOf(link);
    const ways = (await this.gateways.ways(link.scopeId)).map((way) => ({
      way,
      needs: needsOf(way).filter((detail) => !payer[detail]),
    }));
    return {
      reference: link.reference,
      seller: await this.seller(link),
      payerName: link.payerName,
      description: link.description,
      amount: link.amount,
      refundedAmount: link.refundedAmount,
      status: link.status,
      payBy: link.payBy && dayIn(link.payBy),
      expired: isExpired(link, this.now()),
      paidAt: link.paidAt,
      online: ways.length > 0,
      ways,
    };
  }
}

type Payer = Partial<Record<PayerDetail, string>>;

/** The link's own word of its payer first; what it does not say, as they wrote it. */
const payerOf = (link: LinkRow, typed: Payer = {}): Payer => ({
  ...{ email: link.payerEmail ?? typed.email, phone: link.payerPhone ?? typed.phone },
  ...{ city: typed.city, street: typed.street, postcode: typed.postcode },
});

/** The card form, kept with the attempt until its payer opens it. */
const kept = ({ scriptUrl, integrity, brands }: PaymentWidget) => ({
  ...{ scriptUrl, brands, integrity: integrity ?? '' },
});

const unanswered = () =>
  AppError.of(
    HttpStatus.SERVICE_UNAVAILABLE,
    ERROR_CODES.PAYMENT_GATEWAY_FAILED,
    'The payment gateway did not answer',
  );
