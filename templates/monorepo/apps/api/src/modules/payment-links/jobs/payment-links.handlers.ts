import { Inject, Injectable, Logger } from '@nestjs/common';
import { HandlesJob, type JobHandler } from '@rawasi/nest-jobs';
import { Notifier } from '@rawasi/notify';
import { formatDateTime, formatMoney, isLocale, type Locale } from '@rawasi/shared';
import { ENV, type Env } from '../../../config/env';
import { TEMPLATES } from '../../../notify/templates';
// rawasi:feature webhooks
import { WEBHOOKS, type IWebhooks } from '../../webhooks/interfaces/webhooks.interface';
// rawasi:end webhooks
import {
  PAYMENT_LINKS_REPOSITORY,
  type IPaymentLinksRepository,
  type LinkRow,
} from '../interfaces/payment-links.repository.interface';
import { PaymentCheckoutService } from '../payment-checkout.service';
import { PaymentLinksRegistry } from '../payment-links.registry';
import { appUrl, payUrl } from '../urls';
import {
  CHECK_PAYMENT,
  PAYMENT_LINK_PAID,
  PAYMENT_PAID_TWICE,
  PAYMENT_REFUNDED,
  SEND_PAYMENT_LINK,
  type PaymentAttemptData,
  type PaymentLinkData,
  type PaymentRefundData,
  type SendPaymentLinkData,
} from './payment-links.jobs';

/** What is told of links: to their payers, and to whoever asked for the money. */
@Injectable()
export class PaymentLinkMessages {
  constructor(
    @Inject(PAYMENT_LINKS_REPOSITORY) private readonly repo: IPaymentLinksRepository,
    private readonly notifier: Notifier,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** To its payer, in Arabic: their link, their receipt, what came back to them. */
  async toPayer(
    link: LinkRow,
    template: 'paymentLink' | 'paymentReceipt' | 'paymentRefunded',
    channels: ('email' | 'sms')[],
    amount = link.amount,
  ) {
    return this.notifier.notify({
      templateKey: TEMPLATES[template].key,
      recipient: {
        ...(link.payerEmail ? { email: link.payerEmail } : {}),
        ...(link.payerPhone ? { phone: link.payerPhone } : {}),
        locale: 'ar',
      },
      vars: {
        seller: (await this.repo.scopeName(link.scopeId)) ?? this.env.APP_NAME,
        ...{ name: link.payerName, reference: link.reference, description: link.description },
        amount: formatMoney(amount, 'ar'),
        paidAt: link.paidAt ? formatDateTime(link.paidAt, 'ar') : '',
        link: payUrl(this.env, link.token),
      },
      subject: { type: 'payment-links', id: link.id },
      channels,
    });
  }

  /** To whoever asked for it, while they are still here. */
  async toMaker(link: LinkRow, template: 'paymentLinkPaid' | 'paymentPaidTwice') {
    const person = link.createdBy && (await this.repo.person(link.createdBy.id));
    if (!person) return;
    const locale: Locale = isLocale(person.locale) ? person.locale : 'ar';
    await this.notifier.notify({
      templateKey: TEMPLATES[template].key,
      recipient: { userId: person.id, email: person.email, locale },
      vars: {
        ...{ app: this.env.APP_NAME, name: link.payerName, linkId: link.id },
        ...{ reference: link.reference, description: link.description },
        amount: formatMoney(link.amount, locale),
        link: appUrl(this.env, `payment-links/${link.id}`),
      },
      subject: { type: 'payment-links', id: link.id },
    });
  }
}

/** The record's own part comes first, tried again until it is done; then the messages. */
@Injectable()
@HandlesJob(PAYMENT_LINK_PAID)
export class PaymentLinkPaidHandler implements JobHandler<PaymentLinkData> {
  constructor(
    @Inject(PAYMENT_LINKS_REPOSITORY) private readonly repo: IPaymentLinksRepository,
    private readonly registry: PaymentLinksRegistry,
    private readonly messages: PaymentLinkMessages,
    // rawasi:feature webhooks
    @Inject(WEBHOOKS) private readonly webhooks: IWebhooks,
    // rawasi:end webhooks
  ) {}
  // rawasi:feature webhooks

  onModuleInit(): void {
    this.webhooks.kind('payment-links', {
      paid: { ar: 'وصل المبلغ', en: 'Paid' },
      refunded: { ar: 'أُعيد المبلغ أو جزء منه', en: 'Refunded, all or part' },
    });
  }
  // rawasi:end webhooks

  async handle({ linkId }: PaymentLinkData): Promise<void> {
    const link = await this.repo.byId(linkId);
    if (!link?.paidAt) return;
    const { subjectType, subjectId, scopeId, amount } = link;
    if (subjectType && subjectId)
      await this.registry.kinds().get(subjectType)?.paid?.({ scopeId, subjectId, linkId, amount });
    // rawasi:feature webhooks
    await this.webhooks.happened('payment-links', 'paid', {
      ...{ scopeId, once: linkId },
      data: {
        id: linkId,
        reference: link.reference,
        amount,
        via: link.paidVia,
        subjectType,
        subjectId,
      },
    });
    // rawasi:end webhooks
    if (link.payerEmail) await this.messages.toPayer(link, 'paymentReceipt', ['email']);
    // Whoever wrote the transfer down knows.
    if (link.paidVia === 'gateway') await this.messages.toMaker(link, 'paymentLinkPaid');
  }
}

@Injectable()
@HandlesJob(SEND_PAYMENT_LINK)
export class SendPaymentLinkHandler implements JobHandler<SendPaymentLinkData> {
  private readonly logger = new Logger(SendPaymentLinkHandler.name);

  constructor(
    @Inject(PAYMENT_LINKS_REPOSITORY) private readonly repo: IPaymentLinksRepository,
    private readonly messages: PaymentLinkMessages,
  ) {}

  async handle({ linkId, channels }: SendPaymentLinkData): Promise<void> {
    const link = await this.repo.byId(linkId);
    if (link?.status !== 'pending') return;
    for (const sent of await this.messages.toPayer(link, 'paymentLink', channels))
      if (sent.status !== 'sent')
        this.logger.warn(`${link.reference} not sent by ${sent.channel}: ${sent.reason ?? '-'}`);
  }
}

@Injectable()
@HandlesJob(CHECK_PAYMENT)
export class CheckPaymentHandler implements JobHandler<PaymentAttemptData> {
  constructor(
    @Inject(PAYMENT_LINKS_REPOSITORY) private readonly repo: IPaymentLinksRepository,
    private readonly checkouts: PaymentCheckoutService,
  ) {}

  async handle({ attemptId }: PaymentAttemptData): Promise<void> {
    const attempt = await this.repo.attempt(attemptId);
    const link = attempt && (await this.repo.byId(attempt.linkId));
    if (link) await this.checkouts.check(link, attempt);
  }
}

@Injectable()
@HandlesJob(PAYMENT_PAID_TWICE)
export class PaymentPaidTwiceHandler implements JobHandler<PaymentAttemptData> {
  private readonly logger = new Logger(PaymentPaidTwiceHandler.name);

  constructor(
    @Inject(PAYMENT_LINKS_REPOSITORY) private readonly repo: IPaymentLinksRepository,
    private readonly messages: PaymentLinkMessages,
  ) {}

  async handle({ attemptId }: PaymentAttemptData): Promise<void> {
    const attempt = await this.repo.attempt(attemptId);
    const link = attempt && (await this.repo.byId(attempt.linkId));
    if (!link) return;
    this.logger.warn(
      `${link.reference} was paid twice: give back ${attempt.providerPaymentId} at ${attempt.provider}`,
    );
    await this.messages.toMaker(link, 'paymentPaidTwice');
  }
}

@Injectable()
@HandlesJob(PAYMENT_REFUNDED)
export class PaymentRefundedHandler implements JobHandler<PaymentRefundData> {
  constructor(
    @Inject(PAYMENT_LINKS_REPOSITORY) private readonly repo: IPaymentLinksRepository,
    private readonly registry: PaymentLinksRegistry,
    private readonly messages: PaymentLinkMessages,
    // rawasi:feature webhooks
    @Inject(WEBHOOKS) private readonly webhooks: IWebhooks,
    // rawasi:end webhooks
  ) {}

  async handle({ refundId }: PaymentRefundData): Promise<void> {
    const refund = await this.repo.refund(refundId);
    const link = refund && (await this.repo.byId(refund.linkId));
    if (refund?.status !== 'done' || !link) return;
    const { subjectType, subjectId, scopeId, id: linkId } = link;
    const { amount } = refund;
    if (subjectType && subjectId)
      await this.registry
        .kinds()
        .get(subjectType)
        ?.refunded?.({ scopeId, subjectId, linkId, amount });
    // rawasi:feature webhooks
    await this.webhooks.happened('payment-links', 'refunded', {
      ...{ scopeId, once: refundId },
      data: { id: linkId, reference: link.reference, amount, refundId, subjectType, subjectId },
    });
    // rawasi:end webhooks
    if (link.payerEmail) await this.messages.toPayer(link, 'paymentRefunded', ['email'], amount);
  }
}
