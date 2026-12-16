import { DEFAULT_CURRENCY } from '@rawasi/shared';
import {
  bodyText,
  callProvider,
  decimalToMinor,
  fullName,
  header,
  hmacSha256,
  isRecord,
  jsonObject,
  phoneText,
  record,
  refusal,
  requireDetails,
  sameSecret,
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

/** PayTabs' server in each region. An account works only on its own region's server. */
export const PAYTABS_HOSTS = {
  sa: 'https://secure.paytabs.sa',
  ae: 'https://secure.paytabs.com',
  eg: 'https://secure-egypt.paytabs.com',
  om: 'https://secure-oman.paytabs.com',
  jo: 'https://secure-jordan.paytabs.com',
  kw: 'https://secure-kuwait.paytabs.com',
  iq: 'https://secure-iraq.paytabs.com',
  ma: 'https://secure-morocco.paytabs.com',
  qa: 'https://secure-doha.paytabs.com',
  global: 'https://secure-global.paytabs.com',
} as const;

export type PayTabsRegion = keyof typeof PAYTABS_HOSTS;

export interface PayTabsConfig extends Transport {
  /** The profile id from PayTabs' dashboard. */
  profileId: string | number;
  /** The server key from PayTabs' dashboard: it authenticates calls and signs PayTabs' callbacks. */
  serverKey: string;
  /** `sa` (the default) or the account's own region. */
  region?: PayTabsRegion;
}

/**
 * What a PayTabs response status means: `A` authorised; `H` authorised but held for a fraud
 * review, and `P` pending, wait; `V` voided, `E` error, `D` declined, `X` expired.
 */
export function payTabsOutcome(status: string): Exclude<PaymentOutcome, 'ignored'> {
  if (status === 'A') return 'succeeded';
  if (status === 'H' || status === 'P') return 'pending';
  return 'failed';
}

/**
 * The signature PayTabs puts on the payer's return to your page: HMAC-SHA256, with the server
 * key, of the posted fields but `signature`, empty ones left out, sorted by name and URL-encoded
 * as PHP's `http_build_query` does.
 */
export function payTabsReturnSignature(fields: Record<string, string>, serverKey: string): string {
  const query = Object.keys(fields)
    .filter((name) => name !== 'signature' && fields[name] !== '' && fields[name] !== undefined)
    .sort()
    .map((name) => `${phpEncode(name)}=${phpEncode(fields[name] ?? '')}`)
    .join('&');
  return hmacSha256(serverKey, query);
}

/**
 * PayTabs' hosted payment page: mada, Visa, Mastercard, Apple Pay and the rest the profile has.
 * Its callbacks carry `signature`: HMAC-SHA256 of the whole body with the server key, so a
 * callback is believed as it comes.
 */
export class PayTabs implements PaymentProvider {
  readonly provider = 'paytabs';

  constructor(private readonly config: PayTabsConfig) {}

  private get host(): string {
    return PAYTABS_HOSTS[this.config.region ?? 'sa'];
  }

  async createPayment(input: CreatePaymentInput): Promise<PaymentSession> {
    requireDetails(this.provider, [!input.returnUrl && 'returnUrl']);
    const currency = (input.currency ?? DEFAULT_CURRENCY).toUpperCase();
    const customer = this.contact(input, input.billing);
    const shipping = input.shipping ? this.contact(input, input.shipping) : undefined;
    const { status, ok, body } = await this.call('/payment/request', {
      profile_id: this.config.profileId,
      tran_type: 'sale',
      tran_class: 'ecom',
      cart_id: input.orderReference.slice(0, 64),
      cart_description: (input.description ?? input.orderReference).slice(0, 128),
      cart_currency: currency,
      cart_amount: toDecimalAmount(input.amount, currency),
      return: input.returnUrl,
      ...(input.webhookUrl ? { callback: input.webhookUrl } : {}),
      paypage_lang: input.locale ?? 'ar',
      ...(customer ? { customer_details: customer } : {}),
      ...(shipping ? { shipping_details: shipping } : {}),
      ...(input.method ? { payment_methods: [input.method] } : {}),
    });
    const tranRef = text(isRecord(body) ? body.tran_ref : undefined);
    const url = text(isRecord(body) ? body.redirect_url : undefined);
    if (!ok || !tranRef || !url) {
      throw refusal(
        this.provider,
        'PAYMENT_PROVIDER_ERROR',
        'refused the payment',
        status,
        body,
        payTabsSaid,
      );
    }
    return { id: tranRef, reference: { tranRef }, redirectUrl: url };
  }

  async lookup(paymentId: string, reference: PaymentReference = {}): Promise<PaymentEvent> {
    const { status, ok, body } = await this.call('/payment/query', {
      profile_id: this.config.profileId,
      tran_ref: paymentId,
    });
    if (!ok || !isRecord(body) || text(body.tran_ref) !== paymentId) {
      throw refusal(
        this.provider,
        'PAYMENT_PROVIDER_ERROR',
        'did not say what became of it',
        status,
        body,
        payTabsSaid,
      );
    }
    return this.event(body, reference);
  }

  async refund(input: RefundInput): Promise<RefundResult> {
    const tranRef = input.reference.tranRef;
    if (!tranRef) {
      throw new PaymentError(
        'REFUND_FAILED',
        this.provider,
        'the reference has no transaction reference',
      );
    }
    const currency = (input.currency ?? DEFAULT_CURRENCY).toUpperCase();
    const { status, ok, body } = await this.call(
      '/payment/request',
      {
        profile_id: this.config.profileId,
        tran_type: 'refund',
        tran_class: 'ecom',
        cart_id: input.refundReference.slice(0, 64),
        cart_description: `Refund ${input.refundReference}`.slice(0, 128),
        cart_currency: currency,
        cart_amount: toDecimalAmount(input.amount, currency),
        tran_ref: tranRef,
      },
      'REFUND_OUTCOME_UNKNOWN',
    );
    const state = text(record(body, 'payment_result').response_status);
    const refundRef = text(isRecord(body) ? body.tran_ref : undefined);
    if (ok && refundRef && state === 'A') return { id: refundRef, status: 'succeeded' };
    if (ok && refundRef && state === 'P') return { id: refundRef, status: 'pending' };
    throw refusal(
      this.provider,
      ok && !state ? 'REFUND_OUTCOME_UNKNOWN' : 'REFUND_FAILED',
      ok && !state ? 'did not say what became of the refund' : 'refused the refund',
      status,
      body,
      payTabsSaid,
    );
  }

  verifyWebhook(rawBody: Buffer | string, headers: WebhookHeaders): Promise<PaymentEvent | null> {
    return new Promise((resolve) => resolve(this.readWebhook(rawBody, headers)));
  }

  private readWebhook(rawBody: Buffer | string, headers: WebhookHeaders): PaymentEvent | null {
    const signature = header(headers, 'signature');
    if (
      !this.config.serverKey ||
      !sameSecret(signature?.toLowerCase(), hmacSha256(this.config.serverKey, bodyText(rawBody)))
    ) {
      return null;
    }
    const callback = jsonObject(rawBody);
    if (!callback) return null;
    // Only a sale says anything about a payment; a refund or a void is acknowledged.
    if (text(callback.tran_type)?.toLowerCase() !== 'sale') {
      return {
        eventId: `${text(callback.tran_type) ?? 'callback'}:${text(callback.tran_ref) ?? ''}`,
        eventType: text(record(callback, 'payment_result').response_status) ?? '',
        outcome: 'ignored',
        payload: callback,
      };
    }
    return this.event(callback);
  }

  private event(body: Record<string, unknown>, reference: PaymentReference = {}): PaymentEvent {
    const tranRef = text(body.tran_ref) ?? '';
    const status = text(record(body, 'payment_result').response_status) ?? '';
    // What was taken, once there is a result; what was asked, before.
    const total = decimalToMinor(body.tran_total, text(body.tran_currency)?.toUpperCase());
    const currency = (total ? text(body.tran_currency) : text(body.cart_currency))?.toUpperCase();
    return {
      eventId: `${tranRef}:${status || 'none'}`,
      eventType: status,
      paymentId: tranRef,
      // No result yet: the payer has not paid.
      outcome: status ? payTabsOutcome(status) : 'pending',
      amount: total || decimalToMinor(body.cart_amount, currency),
      currency,
      reference: { ...reference, tranRef },
      payload: body,
    };
  }

  private contact(input: CreatePaymentInput, address: PaymentAddress | undefined) {
    const details = {
      name: fullName(input.customer),
      email: input.customer?.email?.trim(),
      phone: phoneText(input.customer?.phone),
      street1: [address?.street1, address?.street2].filter(Boolean).join(', ') || undefined,
      city: address?.city,
      state: address?.state,
      country: address?.country?.toUpperCase(),
      zip: address?.postcode,
    };
    const given = Object.entries(details).filter(([, value]) => value);
    return given.length > 0 ? Object.fromEntries(given) : undefined;
  }

  private async call(path: string, json: unknown, noAnswer?: PaymentErrorCode) {
    if (!this.config.serverKey || !this.config.profileId) {
      throw new PaymentError(
        'PAYMENT_NOT_CONFIGURED',
        this.provider,
        'needs its profile id and server key',
      );
    }
    return callProvider(this.provider, this.config, `${this.host}${path}`, {
      headers: { authorization: this.config.serverKey },
      json,
      noAnswer,
      credentials: 'the server key',
      said: payTabsSaid,
    });
  }
}

/** URL encoding as PHP's `urlencode`: spaces as `+`, and `!'()*~` escaped too. */
function phpEncode(value: string): string {
  return encodeURIComponent(value)
    .replace(/%20/g, '+')
    .replace(/[!'()*~]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

function payTabsSaid(body: unknown): string | undefined {
  if (!isRecord(body)) return undefined;
  const result = record(body, 'payment_result');
  return (
    [text(body.code), text(body.message), text(result.response_code), text(result.response_message)]
      .filter(Boolean)
      .join(' ') || undefined
  );
}
