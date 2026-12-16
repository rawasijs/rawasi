import { DEFAULT_CURRENCY } from '@rawasi/shared';
import {
  callProvider,
  decimalToMinor,
  fullName,
  header,
  isRecord,
  jsonObject,
  phoneText,
  record,
  refusal,
  refuseSaveCard,
  requireDetails,
  sameSecret,
  text,
  type Transport,
} from './http';
import { toDecimalAmount } from './money';
import {
  PaymentError,
  type CreatePaymentInput,
  type PaymentEvent,
  type PaymentOutcome,
  type PaymentProvider,
  type PaymentReference,
  type PaymentSession,
  type RefundInput,
  type RefundResult,
  type WebhookHeaders,
} from './types';

/** Tabby's API in each region. Every call goes to the merchant's own region. */
export const TABBY_HOSTS = {
  sa: 'https://api.tabby.sa',
  ae: 'https://api.tabby.ai',
} as const;

export type TabbyRegion = keyof typeof TABBY_HOSTS;

/** The header Tabby sends your webhook secret in, unless you registered another. */
export const TABBY_WEBHOOK_HEADER = 'x-auth-key';

export interface TabbyConfig extends Transport {
  /** The secret key (`sk_…`): it authenticates every call. The key picks test or live. */
  secretKey: string;
  /** The merchant code Tabby gave the store. */
  merchantCode: string;
  /** `sa` (the default) or `ae`. */
  region?: TabbyRegion;
  /**
   * The value registered with your webhook (`header.value`), and its header (`header.title`,
   * `x-auth-key` by default). Without it no webhook is believed.
   */
  webhookSecret?: string;
  webhookHeader?: string;
}

/** What a Tabby payment's status means. An authorized payment is captured by `lookup`. */
export function tabbyOutcome(status: string): Exclude<PaymentOutcome, 'ignored'> {
  const upper = status.toUpperCase();
  if (upper === 'CLOSED') return 'succeeded';
  if (upper === 'REJECTED' || upper === 'EXPIRED') return 'failed';
  return 'pending';
}

/**
 * Tabby: pay in four, on Tabby's page. The store's region decides the host; the secret key
 * authenticates every call.
 *
 * What the payer approves is taken at once: `lookup` captures an authorized payment in full,
 * under a capture id Tabby treats as the same capture when it is sent again, and reads it as
 * succeeded once Tabby closes it. Tabby's webhooks are notices: the secret header is checked,
 * then the payment is asked for, as Tabby asks.
 */
export class Tabby implements PaymentProvider {
  readonly provider = 'tabby';

  constructor(private readonly config: TabbyConfig) {}

  private get host(): string {
    return TABBY_HOSTS[this.config.region ?? 'sa'];
  }

  async createPayment(input: CreatePaymentInput): Promise<PaymentSession> {
    refuseSaveCard(this.provider, input);
    const customer = input.customer;
    const items = input.items ?? [];
    requireDetails(this.provider, [
      !input.returnUrl && 'returnUrl',
      !fullName(customer) && 'the payer’s name',
      !customer?.email?.trim() && 'the payer’s email',
      !customer?.phone?.trim() && 'the payer’s phone',
      (!input.shipping?.city || !input.shipping.street1 || !input.shipping.postcode) &&
        'the shipping city, street and postcode',
      items.length === 0 && 'the order’s lines',
      items.some((item) => !item.category?.trim()) && 'a category for every line',
      !input.history && 'the payer’s history with you',
    ]);
    const currency = (input.currency ?? DEFAULT_CURRENCY).toUpperCase();
    const money = (minor: number) => toDecimalAmount(minor, currency);
    const shipping = input.shipping ?? {};
    const { status, ok, body } = await this.call('/api/v2/checkout', {
      payment: {
        amount: money(input.amount),
        currency,
        description: input.description ?? input.orderReference,
        buyer: {
          name: fullName(customer),
          email: customer?.email?.trim(),
          phone: phoneText(customer?.phone),
        },
        shipping_address: {
          city: shipping.city,
          address: [shipping.street1, shipping.street2].filter(Boolean).join(', '),
          zip: shipping.postcode,
        },
        order: {
          reference_id: input.orderReference,
          tax_amount: money(input.vatAmount ?? 0),
          shipping_amount: money(input.shippingAmount ?? 0),
          discount_amount: money(0),
          items: items.map((item) => ({
            reference_id: item.reference,
            title: item.name,
            quantity: item.quantity,
            unit_price: money(item.unitAmount),
            category: item.category,
            ...(item.imageUrl ? { image_url: item.imageUrl } : {}),
            ...(item.url ? { product_url: item.url } : {}),
          })),
        },
        buyer_history: {
          registered_since: input.history?.registeredAt,
          loyalty_level: input.history?.paidOrders ?? 0,
        },
        meta: { order_id: input.orderReference },
      },
      lang: input.locale ?? 'ar',
      merchant_code: this.config.merchantCode,
      merchant_urls: {
        success: input.returnUrl,
        cancel: input.cancelUrl ?? input.returnUrl,
        failure: input.returnUrl,
      },
    });
    const payment = record(body, 'payment');
    const paymentId = text(payment.id);
    const state = text(isRecord(body) ? body.status : undefined);
    if (ok && state === 'rejected') {
      const products = record(record(body, 'configuration'), 'products');
      const reason = text(record(products, 'installments').rejection_reason);
      throw new PaymentError(
        'PAYMENT_DECLINED',
        this.provider,
        `will not split this payment${reason ? ` (${reason})` : ''}: offer another way to pay`,
      );
    }
    const installments = record(record(body, 'configuration'), 'available_products').installments;
    const first: unknown = Array.isArray(installments) ? installments[0] : undefined;
    const url = text(isRecord(first) ? first.web_url : undefined);
    if (!ok || !paymentId || !url) {
      throw refusal(
        this.provider,
        'PAYMENT_PROVIDER_ERROR',
        'refused the session',
        status,
        body,
        tabbySaid,
      );
    }
    return { id: paymentId, reference: { paymentId }, redirectUrl: url };
  }

  /** The payment; an authorized one is captured in full first, so it closes. */
  async lookup(paymentId: string, reference: PaymentReference = {}): Promise<PaymentEvent> {
    let payment = await this.payment(paymentId);
    if (text(payment.status)?.toUpperCase() === 'AUTHORIZED') {
      const { ok, body } = await this.call(
        `/api/v2/payments/${encodeURIComponent(paymentId)}/captures`,
        { amount: text(payment.amount), reference_id: `${paymentId}-capture` },
      );
      // Captured, or already captured in another call: Tabby's word on the payment decides.
      payment = ok && isRecord(body) && text(body.status) ? body : await this.payment(paymentId);
    }
    const status = (text(payment.status) ?? '').toUpperCase();
    const currency = text(payment.currency)?.toUpperCase();
    return {
      eventId: `${paymentId}:${status}`,
      eventType: status,
      paymentId,
      outcome: tabbyOutcome(status),
      amount: decimalToMinor(payment.amount, currency),
      currency,
      reference: { ...reference, paymentId },
      payload: payment,
    };
  }

  /**
   * Refunds a closed payment. Tabby treats a refund sent again with the same `refundReference`
   * as the same refund, so sending it again after no answer is safe.
   */
  async refund(input: RefundInput): Promise<RefundResult> {
    const paymentId = input.reference.paymentId;
    if (!paymentId) {
      throw new PaymentError('REFUND_FAILED', this.provider, 'the reference has no payment id');
    }
    const currency = (input.currency ?? DEFAULT_CURRENCY).toUpperCase();
    const { status, ok, body } = await this.call(
      `/api/v2/payments/${encodeURIComponent(paymentId)}/refunds`,
      { amount: toDecimalAmount(input.amount, currency), reference_id: input.refundReference },
    );
    if (!ok)
      throw refusal(this.provider, 'REFUND_FAILED', 'refused the refund', status, body, tabbySaid);
    const refunds =
      isRecord(body) && Array.isArray(body.refunds) ? body.refunds.filter(isRecord) : [];
    const made = refunds.find((refund) => refund.reference_id === input.refundReference);
    return { id: text(made?.id) ?? input.refundReference, status: 'succeeded' };
  }

  async verifyWebhook(
    rawBody: Buffer | string,
    headers: WebhookHeaders,
  ): Promise<PaymentEvent | null> {
    const secret = header(headers, this.config.webhookHeader ?? TABBY_WEBHOOK_HEADER);
    const notice = jsonObject(rawBody);
    if (!notice || !sameSecret(secret, this.config.webhookSecret)) return null;
    const paymentId = text(notice.id);
    if (!paymentId) {
      return { eventId: 'notice:', eventType: '', outcome: 'ignored', payload: notice };
    }
    // A notice, as Tabby says: the payment itself is asked for.
    return this.lookup(paymentId);
  }

  private async payment(paymentId: string): Promise<Record<string, unknown>> {
    const { status, ok, body } = await this.call(
      `/api/v2/payments/${encodeURIComponent(paymentId)}`,
    );
    // An error's body has a status too ("error"): only an answer that succeeded is the payment.
    if (!ok || !isRecord(body) || !text(body.status)) {
      throw refusal(
        this.provider,
        'PAYMENT_PROVIDER_ERROR',
        'did not say what became of it',
        status,
        body,
        tabbySaid,
      );
    }
    return body;
  }

  private async call(path: string, json?: unknown) {
    if (!this.config.secretKey || !this.config.merchantCode) {
      throw new PaymentError(
        'PAYMENT_NOT_CONFIGURED',
        this.provider,
        'needs its secret key and merchant code',
      );
    }
    return callProvider(this.provider, this.config, `${this.host}${path}`, {
      headers: { authorization: `Bearer ${this.config.secretKey}` },
      json,
      credentials: 'the secret key',
      said: tabbySaid,
    });
  }
}

function tabbySaid(body: unknown): string | undefined {
  if (!isRecord(body)) return undefined;
  const errors = Array.isArray(body.errors) ? body.errors.filter(isRecord) : [];
  const fields = errors.map((error) =>
    `${text(error.field) ?? ''} ${text(error.code) ?? ''}`.trim(),
  );
  return [text(body.errorType), text(body.error), ...fields].filter(Boolean).join(' ') || undefined;
}
