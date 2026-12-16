import { randomUUID } from 'node:crypto';
import { DEFAULT_CURRENCY } from '@rawasi/shared';
import {
  callProvider,
  isRecord,
  jsonObject,
  record,
  refusal,
  requireDetails,
  sameSecret,
  text,
  type Transport,
} from './http';
import {
  PaymentError,
  type CreatePaymentInput,
  type PaymentErrorCode,
  type PaymentEvent,
  type PaymentOutcome,
  type PaymentProvider,
  type PaymentReference,
  type PaymentSession,
  type RefundInput,
  type RefundResult,
  type WebhookHeaders,
} from './types';

/** Moyasar's API. One host: the secret key picks test or live. */
export const MOYASAR_API = 'https://api.moyasar.com/v1';

/** The metadata key that carries the payment's id from its checkout to every attempt on it. */
export const MOYASAR_PAYMENT_KEY = 'rawasi_payment_id';

export interface MoyasarConfig extends Transport {
  /** The secret key: `sk_test_…` or `sk_live_…`. */
  secretKey: string;
  /** The webhook's secret token, as set in Moyasar's dashboard. Without it no webhook is believed. */
  webhookSecret?: string;
}

/** What a Moyasar payment's status means for it. A refunded payment was paid: refunds are yours. */
export function moyasarOutcome(status: string): Exclude<PaymentOutcome, 'ignored'> {
  if (status === 'paid' || status === 'captured' || status === 'refunded') return 'succeeded';
  if (status === 'failed' || status === 'voided') return 'failed';
  return 'pending';
}

// Webhooks about money going back: acknowledged, never read as a payment.
const NOT_ABOUT_PAYING = new Set(['payment_refunded', 'payment_voided']);

/**
 * Moyasar's hosted checkout: mada, Visa, Mastercard, Apple Pay, Samsung Pay and STC Pay on
 * Moyasar's own page. Hosted checkouts are turned on per account: ask Moyasar.
 *
 * A checkout has no webhooks of its own; each attempt on it is a payment that carries the
 * checkout's metadata, where this payment's id travels. A webhook's secret token is checked, then
 * the payment is asked for with your key, so what is believed is Moyasar's answer. A new webhook's
 * one-time verification code is sent back to Moyasar as it arrives.
 */
export class Moyasar implements PaymentProvider {
  readonly provider = 'moyasar';

  constructor(private readonly config: MoyasarConfig) {}

  async createPayment(input: CreatePaymentInput): Promise<PaymentSession> {
    requireDetails(this.provider, [!input.returnUrl && 'returnUrl']);
    const id = randomUUID();
    const { status, ok, body } = await this.call('/checkouts', {
      amount: input.amount,
      currency: (input.currency ?? DEFAULT_CURRENCY).toUpperCase(),
      description: input.description ?? input.orderReference,
      // No failure_url: a declined payer stays on the page and may try another card.
      success_url: input.returnUrl,
      ...(input.cancelUrl ? { back_url: input.cancelUrl } : {}),
      ...(input.method ? { payment_methods: [input.method] } : {}),
      metadata: { order_reference: input.orderReference, [MOYASAR_PAYMENT_KEY]: id },
    });
    const checkoutId = text(isRecord(body) ? body.id : undefined);
    const url = text(isRecord(body) ? body.url : undefined);
    if (!ok || !checkoutId || !url) {
      const notAllowed = isRecord(body) && body.type === 'hosted_checkout_not_allowed';
      throw refusal(
        this.provider,
        notAllowed ? 'PAYMENT_NOT_CONFIGURED' : 'PAYMENT_PROVIDER_ERROR',
        notAllowed
          ? 'has no hosted checkouts on this account: ask Moyasar to turn them on'
          : 'refused the checkout',
        status,
        body,
        moyasarSaid,
      );
    }
    return { id, reference: { checkoutId }, redirectUrl: url };
  }

  /** The checkout, then the payment that completed it. */
  async lookup(paymentId: string, reference: PaymentReference = {}): Promise<PaymentEvent> {
    const checkoutId = reference.checkoutId;
    requireDetails(this.provider, [!checkoutId && 'the checkout id from the session’s reference']);
    const { status, ok, body } = await this.call(
      `/checkouts/${encodeURIComponent(checkoutId ?? '')}`,
    );
    const state = text(isRecord(body) ? body.status : undefined);
    if (!ok || !isRecord(body) || !state) {
      throw refusal(
        this.provider,
        'PAYMENT_PROVIDER_ERROR',
        'did not say what became of it',
        status,
        body,
        moyasarSaid,
      );
    }
    const paid = text(body.payment_id);
    if (state === 'completed' && paid) return this.paymentEvent(paid, paymentId, reference);
    return {
      eventId: `${checkoutId ?? ''}:${state}`,
      eventType: state,
      paymentId,
      outcome: state === 'expired' || state === 'canceled' ? 'failed' : 'pending',
      payload: body,
    };
  }

  async refund(input: RefundInput): Promise<RefundResult> {
    const moyasarId = input.reference.paymentId;
    if (!moyasarId) {
      throw new PaymentError(
        'REFUND_FAILED',
        this.provider,
        'the reference has no payment id: keep the one from the event that said it succeeded',
      );
    }
    const { status, ok, body } = await this.call(
      `/payments/${encodeURIComponent(moyasarId)}/refund`,
      { amount: input.amount },
      'REFUND_OUTCOME_UNKNOWN',
    );
    if (!ok || !isRecord(body) || body.status !== 'refunded') {
      throw refusal(
        this.provider,
        ok ? 'REFUND_OUTCOME_UNKNOWN' : 'REFUND_FAILED',
        ok ? 'did not say what became of the refund' : 'refused the refund',
        status,
        body,
        moyasarSaid,
      );
    }
    // A refund is not an object of its own at Moyasar: it is the payment, now refunded.
    return { id: moyasarId, status: 'succeeded' };
  }

  async verifyWebhook(
    rawBody: Buffer | string,
    _headers: WebhookHeaders,
  ): Promise<PaymentEvent | null> {
    const event = jsonObject(rawBody);
    if (!event || !sameSecret(text(event.secret_token), this.config.webhookSecret)) return null;
    const type = text(event.type) ?? '';
    const data = record(event, 'data');
    if (type === 'webhook_verification') return this.confirmWebhook(text(event.id), data);
    const moyasarId = text(data.id);
    const paymentId = text(record(data, 'metadata')[MOYASAR_PAYMENT_KEY]);
    // Not about paying, or not a payment made through a checkout made here.
    if (!type.startsWith('payment_') || NOT_ABOUT_PAYING.has(type) || !moyasarId || !paymentId) {
      return {
        eventId: `${type || 'event'}:${text(event.id) ?? ''}`,
        eventType: type,
        outcome: 'ignored',
        payload: { id: event.id, type, data },
      };
    }
    // The token travels in the body, so the body is not taken at its word.
    return this.paymentEvent(moyasarId, paymentId);
  }

  /**
   * A new webhook may get nothing until its one-time code comes back to Moyasar, and the code is
   * sent once: it is sent back here, and kept out of the log.
   */
  private async confirmWebhook(
    eventId: string | undefined,
    data: Record<string, unknown>,
  ): Promise<PaymentEvent> {
    const webhookId = text(data.webhook_id);
    const code = text(data.verification_code);
    if (webhookId && code) {
      const { status, ok, body } = await this.call(
        `/webhooks/${encodeURIComponent(webhookId)}/verify`,
        { code },
      );
      if (!ok) {
        throw refusal(
          this.provider,
          'PAYMENT_PROVIDER_ERROR',
          'refused the webhook’s verification code: ask Moyasar to resend it',
          status,
          body,
          moyasarSaid,
        );
      }
    }
    return {
      eventId: `webhook_verification:${eventId ?? ''}`,
      eventType: 'webhook_verification',
      outcome: 'ignored',
      payload: { id: eventId, type: 'webhook_verification', webhook_id: webhookId },
    };
  }

  private async paymentEvent(
    moyasarId: string,
    paymentId: string,
    reference: PaymentReference = {},
  ): Promise<PaymentEvent> {
    const { status, ok, body } = await this.call(`/payments/${encodeURIComponent(moyasarId)}`);
    const state = text(isRecord(body) ? body.status : undefined);
    if (!ok || !isRecord(body) || !state) {
      throw refusal(
        this.provider,
        'PAYMENT_PROVIDER_ERROR',
        'did not say what became of the payment',
        status,
        body,
        moyasarSaid,
      );
    }
    const amount = body.amount;
    return {
      eventId: `${moyasarId}:${state}`,
      eventType: state,
      paymentId,
      outcome: moyasarOutcome(state),
      // Moyasar counts in minor units already.
      amount: Number.isSafeInteger(amount) ? (amount as number) : undefined,
      currency: text(body.currency)?.toUpperCase(),
      reference: { ...reference, paymentId: moyasarId },
      payload: body,
    };
  }

  private async call(
    path: string,
    json?: unknown,
    noAnswer?: PaymentErrorCode,
  ): Promise<{ status: number; ok: boolean; body: unknown }> {
    if (!this.config.secretKey) {
      throw new PaymentError('PAYMENT_NOT_CONFIGURED', this.provider, 'needs its secret key');
    }
    return callProvider(this.provider, this.config, `${MOYASAR_API}${path}`, {
      // Basic, with the secret key as the user and no password.
      headers: {
        authorization: `Basic ${Buffer.from(`${this.config.secretKey}:`).toString('base64')}`,
      },
      json,
      noAnswer,
      credentials: 'the secret key',
      said: moyasarSaid,
    });
  }
}

function moyasarSaid(body: unknown): string | undefined {
  if (!isRecord(body)) return undefined;
  return [text(body.type), text(body.message)].filter(Boolean).join(' ') || undefined;
}
