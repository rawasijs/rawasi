import { createDecipheriv } from 'node:crypto';
import { DEFAULT_CURRENCY } from '@rawasi/shared';
import { fromDecimalAmount, majorUnit, toDecimalAmount } from './money';
import {
  PAYMENT_ERROR_CODES,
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

/** HyperPay's two servers. Fixed: the keys pick the merchant, never the host. */
export const HYPERPAY_HOSTS = {
  test: 'https://eu-test.oppwa.com',
  live: 'https://eu-prod.oppwa.com',
} as const;

/**
 * A merchant in Saudi Arabia is given one entity per method: mada on its own (shown first, as the
 * scheme requires), Visa and Mastercard together.
 */
export const HYPERPAY_METHODS = {
  mada: { brands: 'MADA' },
  card: { brands: 'VISA MASTER' },
} as const;

export type HyperPayMethod = keyof typeof HYPERPAY_METHODS;

/** HyperPay answers two status questions a minute about one checkout: ask no more often. */
export const HYPERPAY_LOOKUP_SPACING_MS = 30_000;

/** How long a call to a provider may take before it counts as no answer. */
export const PAYMENT_TIMEOUT_MS = 15_000;

export interface HyperPayConfig {
  /** The access token from HyperPay's dashboard. */
  accessToken: string;
  /** The entity id HyperPay gave you for each method you offer. */
  entities: Partial<Record<HyperPayMethod, string>>;
  /** The 64-hex-character key from HyperPay's webhook settings. Without it no webhook is believed. */
  webhookKey?: string;
  /** The test server (`eu-test.oppwa.com`), with its own rules: see the class. */
  test?: boolean;
  fetch?: typeof fetch;
  timeoutMs?: number;
}

// OPPWA's published result-code patterns: taken; taken and worth a look (the money is taken either
// way); still pending. Anything else is a refusal.
const SUCCEEDED = /^(000\.000\.|000\.100\.1|000\.[36]|000\.400\.[1][12]0|000\.500\.)/;
const REVIEW = /^(000\.400\.0[^3]|000\.400\.100)/;
const PENDING = /^(000\.200|800\.400\.5|100\.400\.500)/;
const HEX = /^(?:[0-9a-f]{2})+$/i;

/** What a HyperPay result code means for the payment. */
export function hyperPayOutcome(code: string): Exclude<PaymentOutcome, 'ignored'> {
  if (SUCCEEDED.test(code) || REVIEW.test(code)) return 'succeeded';
  if (PENDING.test(code)) return 'pending';
  return 'failed';
}

interface OppwaBody {
  id?: string;
  ndc?: string;
  integrity?: unknown;
  paymentType?: string;
  paymentBrand?: string;
  amount?: string;
  currency?: string;
  result?: { code?: string; description?: string };
}

/**
 * HyperPay (OPPWA's COPYandPAY): mada, Visa and Mastercard.
 *
 * The checkout is made here; its card form is HyperPay's script on your own pay page, so card data
 * goes from the browser to HyperPay and never through your server. When the payer comes back, ask
 * HyperPay with `lookup`; its webhooks are encrypted with your key, and opening one is the proof.
 *
 * The test server has rules of its own, kept here: `testMode=EXTERNAL` on checkouts and refunds,
 * a 3-D Secure 2 flag, and whole riyals (its simulator declines a fraction), so the amounts it
 * reports are not checked.
 */
export class HyperPay implements PaymentProvider {
  readonly provider = 'hyperpay';

  constructor(private readonly config: HyperPayConfig) {}

  private get host(): string {
    return this.config.test ? HYPERPAY_HOSTS.test : HYPERPAY_HOSTS.live;
  }

  async createPayment(input: CreatePaymentInput): Promise<PaymentSession> {
    const method = this.method(input.method);
    const currency = (input.currency ?? DEFAULT_CURRENCY).toUpperCase();
    const form = new URLSearchParams({
      entityId: this.entity(method),
      amount: this.amount(input.amount, currency),
      currency,
      paymentType: 'DB',
      merchantTransactionId: input.orderReference,
      // The script's Subresource Integrity hash comes back with the checkout.
      integrity: 'true',
    });
    const fields: Record<string, string | undefined> = {
      'customer.email': input.customer?.email,
      'customer.givenName': input.customer?.givenName,
      'customer.surname': input.customer?.surname,
      'billing.street1': input.billing?.street1,
      'billing.city': input.billing?.city,
      'billing.state': input.billing?.state,
      'billing.country': input.billing?.country,
      'billing.postcode': input.billing?.postcode,
    };
    for (const [key, value] of Object.entries(fields))
      if (value?.trim()) form.set(key, value.trim());
    if (this.config.test) {
      form.set('testMode', 'EXTERNAL');
      form.set('customParameters[3DS2_enrolled]', 'true');
    }

    const { status, ok, body } = await this.call('/v1/checkouts', form);
    if (!ok || !body.id || !/^000\.200\.100/.test(body.result?.code ?? '')) {
      throw this.refused('PAYMENT_PROVIDER_ERROR', 'refused the checkout', status, body);
    }
    return {
      id: body.id,
      reference: { method },
      widget: {
        scriptUrl: `${this.host}/v1/paymentWidgets.js?checkoutId=${encodeURIComponent(body.id)}`,
        integrity: typeof body.integrity === 'string' ? body.integrity : null,
        brands: HYPERPAY_METHODS[method].brands,
      },
    };
  }

  /** HyperPay answers a decline with a 4xx and its code: that is an answer, not a failure to ask. */
  async lookup(paymentId: string, reference: PaymentReference = {}): Promise<PaymentEvent> {
    const method = this.method(reference.method);
    const { status, body } = await this.call(
      `/v1/checkouts/${encodeURIComponent(paymentId)}/payment?entityId=${encodeURIComponent(this.entity(method))}`,
    );
    const code = body.result?.code;
    if (!code) {
      throw this.refused('PAYMENT_PROVIDER_ERROR', 'did not say what became of it', status, body);
    }
    return this.event(paymentId, method, code, body);
  }

  async refund(input: RefundInput): Promise<RefundResult> {
    const paymentId = input.reference.paymentId;
    if (!paymentId) {
      throw new PaymentError(
        'REFUND_FAILED',
        this.provider,
        'the reference has no payment id: keep the one from the event that said it succeeded',
      );
    }
    const method = this.method(input.reference.method);
    const currency = (input.currency ?? DEFAULT_CURRENCY).toUpperCase();
    const form = new URLSearchParams({
      entityId: this.entity(method),
      amount: this.amount(input.amount, currency),
      currency,
      paymentType: 'RF',
      // No idempotency header at HyperPay: your id travels as the refund's own transaction id.
      merchantTransactionId: input.refundReference.slice(0, 255),
    });
    // A refund goes in the payment's own mode.
    if (this.config.test) form.set('testMode', 'EXTERNAL');

    const { status, ok, body } = await this.call(
      `/v1/payments/${encodeURIComponent(paymentId)}`,
      form,
      'REFUND_OUTCOME_UNKNOWN',
    );
    const code = body.result?.code;
    if (!code) {
      // A success with no code may still have refunded; a refusal with none did not.
      throw this.refused(
        ok ? 'REFUND_OUTCOME_UNKNOWN' : 'REFUND_FAILED',
        'did not say what became of the refund',
        status,
        body,
      );
    }
    const outcome = hyperPayOutcome(code);
    if (outcome === 'failed')
      throw this.refused('REFUND_FAILED', 'refused the refund', status, body);
    return { id: body.id ?? '', status: outcome };
  }

  /**
   * HyperPay's webhooks are encrypted, not signed: AES-256-GCM with your webhook key, the IV and
   * the 16-byte tag in headers, the body in hex (or as `encryptedBody`). A body that does not open
   * with your key and its whole tag was not sent by HyperPay.
   */
  verifyWebhook(rawBody: Buffer | string, headers: WebhookHeaders): PaymentEvent | null {
    const key = this.config.webhookKey?.trim() ?? '';
    const iv = header(headers, 'x-initialization-vector');
    const tag = header(headers, 'x-authentication-tag');
    if (
      !/^[0-9a-f]{64}$/i.test(key) ||
      !iv ||
      !HEX.test(iv) ||
      !tag ||
      !/^[0-9a-f]{32}$/i.test(tag)
    ) {
      return null;
    }

    let text = (typeof rawBody === 'string' ? rawBody : rawBody.toString('utf8')).trim();
    let event: { type?: unknown; payload?: unknown };
    try {
      if (text.startsWith('{')) {
        const wrapped = JSON.parse(text) as { encryptedBody?: unknown };
        text = typeof wrapped.encryptedBody === 'string' ? wrapped.encryptedBody : '';
      }
      if (!HEX.test(text)) return null;
      const decipher = createDecipheriv(
        'aes-256-gcm',
        Buffer.from(key, 'hex'),
        Buffer.from(iv, 'hex'),
        { authTagLength: 16 },
      );
      decipher.setAuthTag(Buffer.from(tag, 'hex'));
      const plain = Buffer.concat([decipher.update(Buffer.from(text, 'hex')), decipher.final()]);
      event = JSON.parse(plain.toString('utf8')) as typeof event;
    } catch {
      return null;
    }
    if (!isRecord(event)) return null;

    const type = typeof event.type === 'string' ? event.type : '';
    const payload = (isRecord(event.payload) ? event.payload : {}) as OppwaBody;
    const code = payload.result?.code;
    // Only a debit says anything about a payment; a refund or a test ping is acknowledged.
    if (type !== 'PAYMENT' || payload.paymentType !== 'DB' || !payload.ndc || !code) {
      return {
        eventId: `${type || 'event'}:${payload.id ?? ''}`,
        eventType: type,
        outcome: 'ignored',
        payload: event,
      };
    }
    // The checkout id travels as `ndc`; the brand says which entity took the payment.
    return this.event(
      payload.ndc,
      payload.paymentBrand === 'MADA' ? 'mada' : 'card',
      code,
      payload,
    );
  }

  private event(
    paymentId: string,
    method: HyperPayMethod,
    code: string,
    body: OppwaBody,
  ): PaymentEvent {
    const currency = typeof body.currency === 'string' ? body.currency.toUpperCase() : undefined;
    return {
      // One checkout, several attempts: a declined card and then a good one are two events.
      eventId: `${body.id ?? paymentId}:${code}`,
      eventType: code,
      paymentId,
      outcome: hyperPayOutcome(code),
      // The test server is paid in whole riyals, so the amount it reports is not the payment's.
      amount: this.config.test || !currency ? undefined : fromDecimalAmount(body.amount, currency),
      currency,
      ...(body.id ? { reference: { method, paymentId: body.id } } : {}),
      payload: body as Record<string, unknown>,
    };
  }

  private method(value: string | undefined): HyperPayMethod {
    if (value === undefined || value === '') return 'mada';
    if (value === 'mada' || value === 'card') return value;
    throw new PaymentError('PAYMENT_NOT_CONFIGURED', this.provider, `has no method "${value}"`);
  }

  private entity(method: HyperPayMethod): string {
    const entityId = this.config.entities[method];
    if (!this.config.accessToken || !entityId) {
      throw new PaymentError(
        'PAYMENT_NOT_CONFIGURED',
        this.provider,
        `needs its access token and the entity for ${method === 'mada' ? 'mada' : 'Visa / Mastercard'}`,
      );
    }
    return entityId;
  }

  /** On the test server, whole major units, never less than one. */
  private amount(minor: number, currency: string): string {
    if (!this.config.test) return toDecimalAmount(minor, currency);
    const unit = majorUnit(currency);
    return toDecimalAmount(Math.max(1, Math.floor(minor / unit)) * unit, currency);
  }

  /**
   * A POST with a form, or a GET. No answer (network, time, 5xx) throws `noAnswer`; a busy server
   * (429) or refused credentials (401, 403) throw what they mean whatever was asked.
   */
  private async call(
    path: string,
    form?: URLSearchParams,
    noAnswer: PaymentErrorCode = PAYMENT_ERROR_CODES.PAYMENT_PROVIDER_UNREACHABLE,
  ): Promise<{ status: number; ok: boolean; body: OppwaBody }> {
    let res: Response;
    try {
      res = await (this.config.fetch ?? fetch)(`${this.host}${path}`, {
        method: form ? 'POST' : 'GET',
        headers: {
          accept: 'application/json',
          authorization: `Bearer ${this.config.accessToken}`,
          ...(form ? { 'content-type': 'application/x-www-form-urlencoded' } : {}),
        },
        body: form?.toString(),
        signal: AbortSignal.timeout(this.config.timeoutMs ?? PAYMENT_TIMEOUT_MS),
      });
    } catch (e) {
      const name = e instanceof Error ? e.name : '';
      throw new PaymentError(
        noAnswer,
        this.provider,
        name === 'TimeoutError' || name === 'AbortError' ? 'no answer in time' : 'unreachable',
      );
    }
    const parsed: unknown = await res.json().catch(() => null);
    const body = (isRecord(parsed) ? parsed : {}) as OppwaBody;
    // Our own credentials refused: never read as what became of a payment.
    if (res.status === 401 || res.status === 403) {
      throw this.refused('PAYMENT_NOT_CONFIGURED', 'refused the access token', res.status, body);
    }
    // Busy: nothing was done, so it is safe to ask again whatever was asked.
    if (res.status === 429)
      throw this.refused('PAYMENT_PROVIDER_UNREACHABLE', 'is busy', 429, body);
    if (res.status >= 500) throw this.refused(noAnswer, 'failed', res.status, body);
    return { status: res.status, ok: res.ok, body };
  }

  private refused(
    code: PaymentErrorCode,
    what: string,
    status: number,
    body: OppwaBody,
  ): PaymentError {
    const said = [body.result?.code, body.result?.description].filter(Boolean).join(' ');
    return new PaymentError(
      code,
      this.provider,
      `${what} (HTTP ${status}${said ? `, ${said}` : ''})`,
    );
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function header(headers: WebhookHeaders, name: string): string | undefined {
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === name) return Array.isArray(value) ? value[0] : value;
  }
  return undefined;
}
