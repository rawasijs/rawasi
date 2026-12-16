import { randomUUID } from 'node:crypto';
import { DEFAULT_CURRENCY } from '@rawasi/shared';
import {
  callProvider,
  decimalToMinor,
  hmacSha256,
  isRecord,
  jsonObject,
  record,
  refusal,
  refuseSaveCard,
  requireDetails,
  saudiMobileParts,
  text,
  type Transport,
} from './http';
import { toDecimalAmount } from './money';
import {
  PaymentError,
  type CreatePaymentInput,
  type PaymentAddress,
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

/** Geidea's API and hosted page in each region. */
export const GEIDEA_HOSTS = {
  sa: {
    api: 'https://api.ksamerchant.geidea.net',
    page: 'https://www.ksamerchant.geidea.net/hpp/checkout/',
  },
  eg: {
    api: 'https://api.merchant.geidea.net',
    page: 'https://www.merchant.geidea.net/hpp/checkout/',
  },
  ae: { api: 'https://api.geidea.ae', page: 'https://payments.geidea.ae/hpp/checkout/' },
} as const;

export type GeideaRegion = keyof typeof GEIDEA_HOSTS;

export interface GeideaConfig extends Transport {
  /** The merchant public key. */
  publicKey: string;
  /** The API password: it authenticates calls and signs what is sent. */
  apiPassword: string;
  /** `sa` (the default), `eg` or `ae`. */
  region?: GeideaRegion;
  /** The time each signed request carries; the machine's clock when left out. */
  now?: () => Date;
}

// Geidea takes countries in three letters.
const ALPHA3: Record<string, string> = {
  SA: 'SAU',
  AE: 'ARE',
  KW: 'KWT',
  BH: 'BHR',
  QA: 'QAT',
  OM: 'OMN',
  EG: 'EGY',
  JO: 'JOR',
};

/**
 * What a Geidea order means: `Success` is paid (unless only authorised), `Failed` is not, anything
 * else (`InProgress`) is still open.
 */
export function geideaOutcome(
  status: string,
  detailedStatus = '',
): Exclude<PaymentOutcome, 'ignored'> {
  if (status === 'Success') return /authori[sz]ed$/i.test(detailedStatus) ? 'pending' : 'succeeded';
  if (status === 'Failed') return 'failed';
  return 'pending';
}

/** The time a signed Geidea request carries, as Geidea writes it: `2/21/2024 5:16:48 AM` (UTC). */
export function geideaTimestamp(now: Date): string {
  const hours = now.getUTCHours();
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${now.getUTCMonth() + 1}/${now.getUTCDate()}/${now.getUTCFullYear()} ` +
    `${hours % 12 || 12}:${pad(now.getUTCMinutes())}:${pad(now.getUTCSeconds())} ${hours < 12 ? 'AM' : 'PM'}`
  );
}

/**
 * Geidea's hosted checkout: mada, Visa, Mastercard, Apple Pay and the rest the account has, on
 * Geidea's page. The payment goes by a reference made here, which every Geidea order of it
 * carries. Geidea's callback is a notice: the order itself is asked for.
 */
export class Geidea implements PaymentProvider {
  readonly provider = 'geidea';

  constructor(private readonly config: GeideaConfig) {}

  private get hosts() {
    return GEIDEA_HOSTS[this.config.region ?? 'sa'];
  }

  async createPayment(input: CreatePaymentInput): Promise<PaymentSession> {
    refuseSaveCard(this.provider, input);
    requireDetails(this.provider, [
      !input.webhookUrl && 'webhookUrl: Geidea sends every result there',
    ]);
    const currency = (input.currency ?? DEFAULT_CURRENCY).toUpperCase();
    const amount = toDecimalAmount(input.amount, currency);
    const id = randomUUID();
    const timestamp = this.timestamp();
    const customer = input.customer;
    const phone = saudiMobileParts(customer?.phone);
    const address = (a: PaymentAddress | undefined) =>
      a && {
        country: ALPHA3[(a.country ?? '').toUpperCase()] ?? a.country,
        city: a.city,
        street: [a.street1, a.street2].filter(Boolean).join(', ') || undefined,
        postalCode: a.postcode,
      };
    const { status, ok, body } = await this.call('/payment-intent/api/v2/direct/session', {
      amount: Number(amount),
      currency,
      timestamp,
      merchantReferenceId: id,
      signature: this.sign(`${this.config.publicKey}${amount}${currency}${id}${timestamp}`),
      paymentOperation: 'Pay',
      language: input.locale ?? 'ar',
      callbackUrl: input.webhookUrl,
      ...(input.returnUrl ? { returnUrl: input.returnUrl } : {}),
      customer: {
        ...(customer?.email?.trim() ? { email: customer.email.trim() } : {}),
        ...(phone ? { phoneNumber: phone.number, phoneCountryCode: `+${phone.countryCode}` } : {}),
        ...(customer?.givenName?.trim() ? { firstName: customer.givenName.trim() } : {}),
        ...(customer?.surname?.trim() ? { lastName: customer.surname.trim() } : {}),
        address: { billing: address(input.billing), shipping: address(input.shipping) },
      },
      order: { description: input.description ?? input.orderReference },
      appearance: { uiMode: 'redirection' },
    });
    const sessionId = text(record(body, 'session').id);
    if (!ok || !sessionId || text(isRecord(body) ? body.responseCode : undefined) !== '000') {
      throw refusal(
        this.provider,
        'PAYMENT_PROVIDER_ERROR',
        'refused the session',
        status,
        body,
        geideaSaid,
      );
    }
    return {
      id,
      reference: { merchantReferenceId: id, callbackUrl: input.webhookUrl ?? '' },
      redirectUrl: `${this.hosts.page}?${sessionId}`,
    };
  }

  /** The order made under this payment's reference; none yet means the payer has not paid. */
  async lookup(paymentId: string, reference: PaymentReference = {}): Promise<PaymentEvent> {
    const { status, ok, body } = await this.call(
      `/pgw/api/v1/direct/order?MerchantReferenceId=${encodeURIComponent(paymentId)}`,
    );
    const order = record(body, 'order');
    const orderId = text(order.orderId);
    if (status === 404 || (ok && !orderId)) {
      return {
        eventId: `${paymentId}:none`,
        eventType: 'none',
        paymentId,
        outcome: 'pending',
        reference,
        payload: isRecord(body) ? body : {},
      };
    }
    if (!ok || !orderId) {
      throw refusal(
        this.provider,
        'PAYMENT_PROVIDER_ERROR',
        'did not say what became of it',
        status,
        body,
        geideaSaid,
      );
    }
    const state = text(order.status) ?? '';
    const detailed = text(order.detailedStatus) ?? '';
    const currency = text(order.currency)?.toUpperCase();
    return {
      eventId: `${orderId}:${state}:${detailed}`,
      eventType: detailed || state,
      paymentId,
      outcome: geideaOutcome(state, detailed),
      amount: decimalToMinor(order.totalAmount ?? order.amount, currency),
      currency,
      reference: { ...reference, merchantReferenceId: paymentId, orderId },
      payload: order,
    };
  }

  async refund(input: RefundInput): Promise<RefundResult> {
    const orderId = input.reference.orderId;
    if (!orderId) {
      throw new PaymentError(
        'REFUND_FAILED',
        this.provider,
        'the reference has no order id: keep the one from the event that said it succeeded',
      );
    }
    const currency = (input.currency ?? DEFAULT_CURRENCY).toUpperCase();
    const amount = toDecimalAmount(input.amount, currency);
    const timestamp = this.timestamp();
    const { status, ok, body } = await this.call(
      '/pgw/api/v2/direct/refund',
      {
        orderId,
        refundAmount: Number(amount),
        timestamp,
        signature: this.sign(`${timestamp}${this.config.publicKey}${amount}${orderId}`),
        ...(input.reference.callbackUrl ? { callbackUrl: input.reference.callbackUrl } : {}),
      },
      'REFUND_OUTCOME_UNKNOWN',
    );
    const code = text(isRecord(body) ? body.responseCode : undefined);
    if (ok && code === '000') return { id: orderId, status: 'succeeded' };
    throw refusal(
      this.provider,
      ok && !code ? 'REFUND_OUTCOME_UNKNOWN' : 'REFUND_FAILED',
      ok && !code ? 'did not say what became of the refund' : 'refused the refund',
      status,
      body,
      geideaSaid,
    );
  }

  /** Any callback naming a payment made here: the order itself is asked for, with your key. */
  async verifyWebhook(
    rawBody: Buffer | string,
    _headers: WebhookHeaders,
  ): Promise<PaymentEvent | null> {
    const callback = jsonObject(rawBody);
    const reference = text(record(callback, 'order').merchantReferenceId);
    if (!callback || !reference) return null;
    return this.lookup(reference);
  }

  private timestamp(): string {
    return geideaTimestamp((this.config.now ?? (() => new Date()))());
  }

  private sign(data: string): string {
    return hmacSha256(this.config.apiPassword, data, 'base64');
  }

  private async call(path: string, json?: unknown, noAnswer?: PaymentErrorCode) {
    if (!this.config.publicKey || !this.config.apiPassword) {
      throw new PaymentError(
        'PAYMENT_NOT_CONFIGURED',
        this.provider,
        'needs its public key and API password',
      );
    }
    return callProvider(this.provider, this.config, `${this.hosts.api}${path}`, {
      headers: {
        authorization: `Basic ${Buffer.from(`${this.config.publicKey}:${this.config.apiPassword}`).toString('base64')}`,
      },
      json,
      noAnswer,
      credentials: 'the public key and API password',
      said: geideaSaid,
    });
  }
}

function geideaSaid(body: unknown): string | undefined {
  if (!isRecord(body)) return undefined;
  return (
    [
      text(body.detailedResponseCode) ?? text(body.responseCode),
      text(body.detailedResponseMessage) ?? text(body.responseMessage),
    ]
      .filter(Boolean)
      .join(' ') || undefined
  );
}
