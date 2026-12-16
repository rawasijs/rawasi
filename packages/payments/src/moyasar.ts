import { createHmac, randomUUID } from 'node:crypto';
import { DEFAULT_CURRENCY } from '@rawasi/shared';
import {
  callProvider,
  fullYear,
  isRecord,
  jsonObject,
  lastFour,
  record,
  refusal,
  requireDetails,
  sameSecret,
  savedCardIds,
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
  type SavedCard,
  type SavedCardChargeInput,
  type SavedCardCharges,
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
 *
 * Cards are kept by Moyasar's payment form on your own page (`credit_card: { save_card: true }`),
 * not by a hosted checkout: `savedCard` checks the form's token with Moyasar, and
 * `chargeSavedCard` charges it later without the payer.
 */
export class Moyasar implements PaymentProvider, SavedCardCharges {
  readonly provider = 'moyasar';
  readonly keepsCardOnPaymentPage = false;

  constructor(private readonly config: MoyasarConfig) {}

  async createPayment(input: CreatePaymentInput): Promise<PaymentSession> {
    if (input.saveCard) {
      throw new PaymentError(
        'PAYMENT_NOT_CONFIGURED',
        this.provider,
        'keeps a card from its payment form on your page (credit_card.save_card), not from a hosted checkout: pass the form’s token to savedCard()',
      );
    }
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

  /** The checkout, then the payment that completed it; a kept card's charge, by its payment id. */
  async lookup(paymentId: string, reference: PaymentReference = {}): Promise<PaymentEvent> {
    if (!reference.checkoutId && reference.paymentId) {
      return this.paymentEvent(reference.paymentId, paymentId, reference);
    }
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

  /**
   * The card behind a token from Moyasar's payment form, checked with Moyasar: kept only once the
   * payer has verified it (3-D Secure), else `PAYMENT_DECLINED`: ask them to add it again.
   */
  async savedCard(tokenId: string): Promise<SavedCard> {
    requireDetails(this.provider, [!tokenId.trim() && 'the token from Moyasar’s form']);
    const { status, ok, body } = await this.call(`/tokens/${encodeURIComponent(tokenId.trim())}`);
    const state = text(isRecord(body) ? body.status : undefined);
    if (!ok || !isRecord(body) || !state) {
      throw refusal(
        this.provider,
        'PAYMENT_PROVIDER_ERROR',
        'did not find the token',
        status,
        body,
        moyasarSaid,
      );
    }
    if (state !== 'active') {
      throw new PaymentError(
        'PAYMENT_DECLINED',
        this.provider,
        `the card is not verified (its token is ${state}): ask the payer to add it again`,
      );
    }
    return {
      provider: this.provider,
      reference: { token: text(body.id) ?? tokenId.trim() },
      brand: text(body.brand)?.toUpperCase(),
      last4: text(body.last_four),
      expiryMonth: Number(text(body.month)) || undefined,
      expiryYear: fullYear(body.year),
    };
  }

  /**
   * A payment from the kept card's token, without 3-D Secure (Moyasar verified the card when it was
   * kept). Its id comes from your `chargeReference`, so Moyasar takes the charge once: after no
   * answer, send it again with the same reference.
   */
  async chargeSavedCard(input: SavedCardChargeInput): Promise<PaymentEvent> {
    const { token } = savedCardIds(this.provider, input.card, ['token']);
    requireDetails(this.provider, [!input.returnUrl && 'returnUrl']);
    const id = this.chargeId(input.chargeReference);
    const { status, ok, body } = await this.call('/payments', {
      given_id: id,
      amount: input.amount,
      currency: (input.currency ?? DEFAULT_CURRENCY).toUpperCase(),
      description: input.description ?? input.chargeReference,
      callback_url: input.returnUrl,
      source: { type: 'token', token },
      metadata: { order_reference: input.chargeReference, [MOYASAR_PAYMENT_KEY]: id },
    });
    if (ok && isRecord(body) && text(body.status)) return this.readPayment(body, id, {});
    // The same charge sent again: Moyasar already has it under this id.
    const again = await this.call(`/payments/${encodeURIComponent(id)}`);
    if (again.ok && isRecord(again.body) && text(again.body.status)) {
      return this.readPayment(again.body, id, {});
    }
    throw refusal(
      this.provider,
      'PAYMENT_PROVIDER_ERROR',
      'refused the charge',
      status,
      body,
      moyasarSaid,
    );
  }

  async deleteSavedCard(card: SavedCard): Promise<void> {
    const { token } = savedCardIds(this.provider, card, ['token']);
    const { status, ok, body } = await this.call(
      `/tokens/${encodeURIComponent(token)}`,
      undefined,
      undefined,
      'DELETE',
    );
    if (!ok && status !== 404) {
      throw refusal(
        this.provider,
        'PAYMENT_PROVIDER_ERROR',
        'did not delete the token',
        status,
        body,
        moyasarSaid,
      );
    }
  }

  /** A UUID for Moyasar's `given_id`, the same for the same charge reference on this account. */
  private chargeId(chargeReference: string): string {
    requireDetails(this.provider, [!chargeReference.trim() && 'chargeReference']);
    const hex = createHmac('sha256', this.config.secretKey)
      .update(`rawasi:charge:${chargeReference}`)
      .digest('hex');
    const variant = ((Number.parseInt(hex.charAt(16), 16) & 0x3) | 0x8).toString(16);
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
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
    if (!ok || !isRecord(body) || !text(body.status)) {
      throw refusal(
        this.provider,
        'PAYMENT_PROVIDER_ERROR',
        'did not say what became of the payment',
        status,
        body,
        moyasarSaid,
      );
    }
    return this.readPayment(body, paymentId, reference);
  }

  private readPayment(
    body: Record<string, unknown>,
    paymentId: string,
    reference: PaymentReference,
  ): PaymentEvent {
    const moyasarId = text(body.id) ?? paymentId;
    const state = text(body.status) ?? '';
    const amount = body.amount;
    const outcome = moyasarOutcome(state);
    const source = record(body, 'source');
    const token = text(source.token);
    return {
      eventId: `${moyasarId}:${state}`,
      eventType: state,
      paymentId,
      outcome,
      // Moyasar counts in minor units already.
      amount: Number.isSafeInteger(amount) ? (amount as number) : undefined,
      currency: text(body.currency)?.toUpperCase(),
      reference: { ...reference, paymentId: moyasarId },
      // A card kept by the payment form with this payment (`save_card`).
      ...(outcome === 'succeeded' && token && source.type !== 'token'
        ? {
            savedCard: {
              provider: this.provider,
              reference: { token },
              brand: text(source.company)?.toUpperCase(),
              last4: lastFour(source.number),
            },
          }
        : {}),
      payload: body,
    };
  }

  private async call(
    path: string,
    json?: unknown,
    noAnswer?: PaymentErrorCode,
    method?: 'DELETE',
  ): Promise<{ status: number; ok: boolean; body: unknown }> {
    if (!this.config.secretKey) {
      throw new PaymentError('PAYMENT_NOT_CONFIGURED', this.provider, 'needs its secret key');
    }
    return callProvider(this.provider, this.config, `${MOYASAR_API}${path}`, {
      method,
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
