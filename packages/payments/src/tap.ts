import { DEFAULT_CURRENCY } from '@rawasi/shared';
import {
  callProvider,
  decimalToMinor,
  header,
  hmacSha256,
  isRecord,
  jsonObject,
  record,
  refusal,
  requireDetails,
  sameSecret,
  savedCardIds,
  saudiMobileParts,
  text,
  type Transport,
} from './http';
import { toDecimalAmount } from './money';
import {
  PaymentError,
  type CreatePaymentInput,
  type PaymentErrorCode,
  type PaymentEvent,
  type PaymentOutcome,
  type PaymentProvider,
  type PaymentReference,
  type PaymentSession,
  type PaymentCustomer,
  type RefundInput,
  type RefundResult,
  type SavedCard,
  type SavedCardChargeInput,
  type SavedCardCharges,
  type WebhookHeaders,
} from './types';

/** Tap's API. One host: the secret key picks test or live. */
export const TAP_API = 'https://api.tap.company/v2';

/** Every method the account has, on Tap's page. Pass a source id as `method` to offer one. */
export const TAP_ALL_METHODS = 'src_all';

export interface TapConfig extends Transport {
  /** The secret key: `sk_test_…` or `sk_live_…`. It also signs Tap's webhooks. */
  secretKey: string;
}

/** What a Tap charge's status means for it. */
export function tapOutcome(status: string): Exclude<PaymentOutcome, 'ignored'> {
  if (status === 'CAPTURED') return 'succeeded';
  if (status === 'INITIATED' || status === 'IN_PROGRESS' || status === 'UNKNOWN') return 'pending';
  return 'failed';
}

/**
 * Tap's `hashstring`: HMAC-SHA256, with the secret key, of the charge's id, amount (in the
 * currency's decimals), currency, gateway and payment references, status and creation time.
 */
export function tapHashString(object: Record<string, unknown>, secretKey: string): string {
  const currency = text(object.currency) ?? '';
  const minor = decimalToMinor(object.amount, currency);
  const amount =
    minor === undefined ? (text(object.amount) ?? '') : toDecimalAmount(minor, currency);
  const reference = record(object, 'reference');
  // A refund keeps its creation time at the top; a charge, in its transaction.
  const created =
    object.object === 'refund' ? text(object.created) : text(record(object, 'transaction').created);
  return hmacSha256(
    secretKey,
    `x_id${text(object.id) ?? ''}x_amount${amount}x_currency${currency}` +
      `x_gateway_reference${text(reference.gateway) ?? ''}` +
      `x_payment_reference${text(reference.payment) ?? ''}` +
      `x_status${text(object.status) ?? ''}x_created${created ?? ''}`,
  );
}

/**
 * Tap's hosted page: mada, Visa, Mastercard, Apple Pay and the rest the account has, through a
 * charge whose `transaction.url` the payer is sent to. Tap signs its webhooks with your secret
 * key (`hashstring`), over the fields that matter, so a webhook is believed as it comes.
 *
 * With `saveCard`, Tap keeps the card (Save Card, turned on by Tap for the account) and the paid
 * charge's event carries it; `chargeSavedCard` charges it later under its payment agreement.
 */
export class Tap implements PaymentProvider, SavedCardCharges {
  readonly provider = 'tap';
  readonly keepsCardOnPaymentPage = true;

  constructor(private readonly config: TapConfig) {}

  async createPayment(input: CreatePaymentInput): Promise<PaymentSession> {
    const customer = input.customer;
    requireDetails(this.provider, [
      !input.returnUrl && 'returnUrl',
      ...this.missingPayer(customer),
      // Tap keeps a card only for a payer with a phone number.
      input.saveCard === true &&
        !saudiMobileParts(customer?.phone) &&
        'the payer’s Saudi mobile, to keep the card',
    ]);
    const currency = (input.currency ?? DEFAULT_CURRENCY).toUpperCase();
    const { status, ok, body } = await this.call(
      '/charges',
      {
        amount: Number(toDecimalAmount(input.amount, currency)),
        currency,
        customer_initiated: true,
        threeDSecure: true,
        save_card: input.saveCard === true,
        description: input.description ?? input.orderReference,
        reference: { transaction: input.orderReference, order: input.orderReference },
        customer: this.payer(customer),
        source: { id: input.method ?? TAP_ALL_METHODS },
        redirect: { url: input.returnUrl },
        ...(input.webhookUrl ? { post: { url: input.webhookUrl } } : {}),
      },
      undefined,
      { lang_code: input.locale ?? 'ar' },
    );
    const chargeId = text(isRecord(body) ? body.id : undefined);
    const url = text(record(body, 'transaction').url);
    if (!ok || !chargeId || !url) {
      throw refusal(
        this.provider,
        'PAYMENT_PROVIDER_ERROR',
        'refused the charge',
        status,
        body,
        tapSaid,
      );
    }
    return { id: chargeId, reference: { chargeId }, redirectUrl: url };
  }

  async lookup(paymentId: string, reference: PaymentReference = {}): Promise<PaymentEvent> {
    const { status, ok, body } = await this.call(`/charges/${encodeURIComponent(paymentId)}`);
    if (!ok || !isRecord(body) || !text(body.status)) {
      throw refusal(
        this.provider,
        'PAYMENT_PROVIDER_ERROR',
        'did not say what became of it',
        status,
        body,
        tapSaid,
      );
    }
    return this.event(body, reference);
  }

  /** Tap takes your refund id as its idempotency key: sending the same refund again is safe. */
  async refund(input: RefundInput): Promise<RefundResult> {
    const chargeId = input.reference.chargeId;
    if (!chargeId) {
      throw new PaymentError('REFUND_FAILED', this.provider, 'the reference has no charge id');
    }
    const currency = (input.currency ?? DEFAULT_CURRENCY).toUpperCase();
    const { status, ok, body } = await this.call('/refunds', {
      charge_id: chargeId,
      amount: Number(toDecimalAmount(input.amount, currency)),
      currency,
      reason: 'requested_by_customer',
      reference: { merchant: input.refundReference, idempotent: input.refundReference },
    });
    const state = text(isRecord(body) ? body.status : undefined);
    const refundId = text(isRecord(body) ? body.id : undefined);
    if (ok && refundId && state === 'REFUNDED') return { id: refundId, status: 'succeeded' };
    if (
      ok &&
      refundId &&
      (state === 'PENDING' || state === 'IN_PROGRESS' || state === 'INITIATED')
    ) {
      return { id: refundId, status: 'pending' };
    }
    throw refusal(
      this.provider,
      ok && !state ? 'PAYMENT_PROVIDER_UNREACHABLE' : 'REFUND_FAILED',
      ok && !state ? 'did not say what became of the refund: send it again' : 'refused the refund',
      status,
      body,
      tapSaid,
    );
  }

  /**
   * A merchant-initiated charge under the card's payment agreement, without 3-D Secure: a fresh
   * token from the kept card (one use, five minutes), then the charge. Tap takes your
   * `chargeReference` as its idempotency key: after no answer, send the same charge again.
   */
  async chargeSavedCard(input: SavedCardChargeInput): Promise<PaymentEvent> {
    const { customerId, cardId, agreementId } = savedCardIds(this.provider, input.card, [
      'customerId',
      'cardId',
      'agreementId',
    ]);
    requireDetails(this.provider, [
      !input.returnUrl && 'returnUrl',
      !input.chargeReference.trim() && 'chargeReference',
      ...this.missingPayer(input.customer),
    ]);
    const token = await this.call('/tokens', {
      saved_card: { card_id: cardId, customer_id: customerId },
    });
    const tokenId = text(isRecord(token.body) ? token.body.id : undefined);
    if (!token.ok || !tokenId) {
      throw refusal(
        this.provider,
        'PAYMENT_PROVIDER_ERROR',
        'refused a token for the kept card',
        token.status,
        token.body,
        tapSaid,
      );
    }
    const currency = (input.currency ?? DEFAULT_CURRENCY).toUpperCase();
    const { status, ok, body } = await this.call('/charges', {
      amount: Number(toDecimalAmount(input.amount, currency)),
      currency,
      customer_initiated: false,
      threeDSecure: false,
      save_card: false,
      payment_agreement: { id: agreementId },
      description: input.description ?? input.chargeReference,
      reference: {
        transaction: input.chargeReference,
        order: input.chargeReference,
        idempotent: input.chargeReference,
      },
      customer: { id: customerId, ...this.payer(input.customer) },
      source: { id: tokenId },
      redirect: { url: input.returnUrl },
    });
    if (!ok || !isRecord(body) || !text(body.status)) {
      throw refusal(
        this.provider,
        'PAYMENT_PROVIDER_ERROR',
        'refused the charge',
        status,
        body,
        tapSaid,
      );
    }
    return this.event(body);
  }

  async deleteSavedCard(card: SavedCard): Promise<void> {
    const { customerId, cardId } = savedCardIds(this.provider, card, ['customerId', 'cardId']);
    const { status, ok, body } = await this.call(
      `/card/${encodeURIComponent(customerId)}/${encodeURIComponent(cardId)}`,
      undefined,
      undefined,
      {},
      'DELETE',
    );
    if (!ok && status !== 404) {
      throw refusal(
        this.provider,
        'PAYMENT_PROVIDER_ERROR',
        'did not delete the card',
        status,
        body,
        tapSaid,
      );
    }
  }

  verifyWebhook(rawBody: Buffer | string, headers: WebhookHeaders): Promise<PaymentEvent | null> {
    return new Promise((resolve) => resolve(this.readWebhook(rawBody, headers)));
  }

  private missingPayer(customer: PaymentCustomer | undefined): (string | false)[] {
    return [
      !customer?.givenName?.trim() && 'the payer’s given name',
      !customer?.email?.trim() &&
        !saudiMobileParts(customer?.phone) &&
        'the payer’s email or Saudi mobile',
    ];
  }

  private payer(customer: PaymentCustomer | undefined): Record<string, unknown> {
    const phone = saudiMobileParts(customer?.phone);
    return {
      first_name: customer?.givenName?.trim(),
      ...(customer?.surname?.trim() ? { last_name: customer.surname.trim() } : {}),
      ...(customer?.email?.trim() ? { email: customer.email.trim() } : {}),
      ...(phone ? { phone: { country_code: 966, number: Number(phone.number) } } : {}),
    };
  }

  private readWebhook(rawBody: Buffer | string, headers: WebhookHeaders): PaymentEvent | null {
    const object = jsonObject(rawBody);
    const signature = header(headers, 'hashstring');
    if (
      !object ||
      !this.config.secretKey ||
      !sameSecret(signature?.toLowerCase(), tapHashString(object, this.config.secretKey))
    ) {
      return null;
    }
    if (object.object !== 'charge') {
      return {
        eventId: `${text(object.object) ?? 'event'}:${text(object.id) ?? ''}:${text(object.status) ?? ''}`,
        eventType: text(object.status) ?? '',
        outcome: 'ignored',
        payload: object,
      };
    }
    return this.event(object);
  }

  private event(charge: Record<string, unknown>, reference: PaymentReference = {}): PaymentEvent {
    const id = text(charge.id) ?? '';
    const status = text(charge.status) ?? '';
    const currency = text(charge.currency)?.toUpperCase();
    const outcome = tapOutcome(status);
    const savedCard = outcome === 'succeeded' ? this.keptCard(charge) : undefined;
    return {
      eventId: `${id}:${status}`,
      eventType: status,
      paymentId: id,
      outcome,
      amount: decimalToMinor(charge.amount, currency),
      currency,
      reference: { ...reference, chargeId: id },
      ...(savedCard ? { savedCard } : {}),
      payload: charge,
    };
  }

  /** The card a payer's own charge kept: its payment agreement names the card and the customer. */
  private keptCard(charge: Record<string, unknown>): SavedCard | undefined {
    const agreement = record(charge, 'payment_agreement');
    const agreementId = text(agreement.id);
    const cardId = text(record(agreement, 'contract').id);
    const customerId = text(record(charge, 'customer').id);
    if (charge.customer_initiated === false || !agreementId || !cardId || !customerId) {
      return undefined;
    }
    const card = record(charge, 'card');
    return {
      provider: this.provider,
      reference: { customerId, cardId, agreementId },
      brand: text(card.brand)?.toUpperCase(),
      last4: text(card.last_four),
    };
  }

  private async call(
    path: string,
    json?: unknown,
    noAnswer?: PaymentErrorCode,
    headers: Record<string, string> = {},
    method?: 'DELETE',
  ): Promise<{ status: number; ok: boolean; body: unknown }> {
    if (!this.config.secretKey) {
      throw new PaymentError('PAYMENT_NOT_CONFIGURED', this.provider, 'needs its secret key');
    }
    return callProvider(this.provider, this.config, `${TAP_API}${path}`, {
      method,
      headers: { authorization: `Bearer ${this.config.secretKey}`, ...headers },
      json,
      noAnswer,
      credentials: 'the secret key',
      said: tapSaid,
    });
  }
}

function tapSaid(body: unknown): string | undefined {
  if (!isRecord(body)) return undefined;
  const errors = Array.isArray(body.errors) ? body.errors.filter(isRecord) : [];
  const first = errors[0] ?? record(body, 'response');
  return (
    [text(first.code), text(first.description) ?? text(first.message)].filter(Boolean).join(' ') ||
    undefined
  );
}
