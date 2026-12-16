import { DEFAULT_CURRENCY } from '@rawasi/shared';
import {
  callProvider,
  decimalToMinor,
  header,
  hmacSha256,
  isRecord,
  jsonObject,
  phoneText,
  record,
  refusal,
  refuseSaveCard,
  requireDetails,
  riyadhDayMonthYear,
  sameSecret,
  text,
  type Transport,
} from './http';
import { toDecimalAmount } from './money';
import {
  PaymentError,
  type CreatePaymentInput,
  type PaymentAddress,
  type PaymentEvent,
  type PaymentOutcome,
  type PaymentProvider,
  type PaymentReference,
  type PaymentSession,
  type RefundInput,
  type RefundResult,
  type WebhookHeaders,
} from './types';

/** Tamara's two servers. Fixed: the token picks the merchant, never the host. */
export const TAMARA_HOSTS = {
  test: 'https://api-sandbox.tamara.co',
  live: 'https://api.tamara.co',
} as const;

export interface TamaraConfig extends Transport {
  /** The API token from Tamara's partners portal. */
  apiToken: string;
  /** The notification token from the portal: it signs Tamara's webhooks. Without it none is believed. */
  notificationToken?: string;
  /** The sandbox (`api-sandbox.tamara.co`). */
  test?: boolean;
  /** Where the payer starts (Tamara's `platform`): `web` by default. */
  platform?: string;
  /** The time a webhook's token is checked against; the machine's clock when left out. */
  now?: () => Date;
}

// Orders Tamara counts as paid for: authorised, then captured, and anything done to them after.
const PAID = new Set([
  'authorised',
  'partially_captured',
  'fully_captured',
  'partially_refunded',
  'fully_refunded',
  'updated',
  'canceled',
]);

/** What a Tamara order's status means. An approved order is authorised by `lookup`. */
export function tamaraOutcome(status: string): Exclude<PaymentOutcome, 'ignored'> {
  if (PAID.has(status)) return 'succeeded';
  if (status === 'declined' || status === 'expired') return 'failed';
  return 'pending';
}

// Notices of what you did yourself (or Tamara did on its schedule) to a paid order.
const NOT_ABOUT_PAYING = new Set(['order_captured', 'order_refunded', 'order_canceled']);

/**
 * Tamara: split in payments, on Tamara's page.
 *
 * An order the payer approves is authorised by `lookup`, after which Tamara counts it paid: that
 * is when it reads succeeded. Capturing it, which tells Tamara it was delivered, is left to Tamara's
 * auto-capture (turn it on in the portal, or Tamara captures 21 days after authorising); until
 * then a refund cancels the order instead. Webhooks carry a token signed with your notification
 * token that does not cover their content, so the order itself is asked for.
 */
export class Tamara implements PaymentProvider {
  readonly provider = 'tamara';

  constructor(private readonly config: TamaraConfig) {}

  private get host(): string {
    return this.config.test ? TAMARA_HOSTS.test : TAMARA_HOSTS.live;
  }

  async createPayment(input: CreatePaymentInput): Promise<PaymentSession> {
    refuseSaveCard(this.provider, input);
    const customer = input.customer;
    const items = input.items ?? [];
    requireDetails(this.provider, [
      !input.returnUrl && 'returnUrl',
      (!customer?.givenName?.trim() || !customer.surname?.trim()) &&
        'the payer’s given name and surname',
      !customer?.phone?.trim() && 'the payer’s phone',
      items.length === 0 && 'the order’s lines',
      !input.history && 'the payer’s history with you',
    ]);
    const currency = (input.currency ?? DEFAULT_CURRENCY).toUpperCase();
    const money = (minor: number) => ({
      amount: Number(toDecimalAmount(minor, currency)),
      currency,
    });
    const history = input.history;
    const address = (a: PaymentAddress | undefined) =>
      a
        ? {
            first_name: customer?.givenName?.trim(),
            last_name: customer?.surname?.trim(),
            line1: a.street1 ?? '',
            line2: a.street2 ?? '',
            region: a.state ?? '',
            city: a.city ?? '',
            country_code: (a.country ?? 'SA').toUpperCase(),
            phone_number: phoneText(customer?.phone),
            ...(a.postcode ? { postal_code: a.postcode } : {}),
          }
        : undefined;
    const { status, ok, body } = await this.call('/checkout', {
      total_amount: money(input.amount),
      shipping_amount: money(input.shippingAmount ?? 0),
      tax_amount: money(input.vatAmount ?? 0),
      order_reference_id: input.orderReference,
      order_number: input.orderReference,
      items: items.map((item) => ({
        name: item.name,
        quantity: item.quantity,
        reference_id: item.reference,
        sku: item.reference,
        unit_price: money(item.unitAmount),
        total_amount: money(item.unitAmount * item.quantity),
        ...(item.imageUrl ? { image_url: item.imageUrl } : {}),
        ...(item.url ? { item_url: item.url } : {}),
      })),
      consumer: {
        first_name: customer?.givenName?.trim(),
        last_name: customer?.surname?.trim(),
        phone_number: phoneText(customer?.phone),
        ...(customer?.email?.trim() ? { email: customer.email.trim() } : {}),
      },
      country_code: (input.shipping?.country ?? input.billing?.country ?? 'SA').toUpperCase(),
      description: (input.description ?? input.orderReference).slice(0, 256),
      merchant_url: {
        success: input.returnUrl,
        failure: input.returnUrl,
        cancel: input.cancelUrl ?? input.returnUrl,
      },
      ...(input.billing ? { billing_address: address(input.billing) } : {}),
      ...(input.shipping ? { shipping_address: address(input.shipping) } : {}),
      platform: this.config.platform ?? 'web',
      is_mobile: false,
      locale: input.locale === 'en' ? 'en_US' : 'ar_SA',
      risk_assessment: {
        is_premium_customer: false,
        account_creation_date: history ? riyadhDayMonthYear(history.registeredAt) : null,
        total_order_count: history?.paidOrders ?? 0,
        date_first_paid: history?.firstPaidAt ? riyadhDayMonthYear(history.firstPaidAt) : null,
        date_last_paid: history?.lastPaidAt ? riyadhDayMonthYear(history.lastPaidAt) : null,
      },
    });
    const orderId = text(isRecord(body) ? body.order_id : undefined);
    const url = text(isRecord(body) ? body.checkout_url : undefined);
    if (!ok || !orderId || !url) {
      throw refusal(
        this.provider,
        'PAYMENT_PROVIDER_ERROR',
        'refused the checkout',
        status,
        body,
        tamaraSaid,
      );
    }
    return { id: orderId, reference: { orderId }, redirectUrl: url };
  }

  /** The order; an approved one is authorised first, so Tamara counts it paid. */
  async lookup(paymentId: string, reference: PaymentReference = {}): Promise<PaymentEvent> {
    let order = await this.order(paymentId);
    if (text(order.status) === 'approved') {
      const { ok, body } = await this.call(
        `/orders/${encodeURIComponent(paymentId)}/authorise`,
        {},
      );
      // Authorised now, or by another call first (a 409): Tamara's word on the order decides.
      order =
        ok && isRecord(body) && text(body.status)
          ? { ...order, ...body }
          : await this.order(paymentId);
    }
    const status = text(order.status) ?? '';
    const total = record(order, 'total_amount');
    const currency = text(total.currency)?.toUpperCase();
    return {
      eventId: `${paymentId}:${status}`,
      eventType: status,
      paymentId,
      outcome: tamaraOutcome(status),
      amount: decimalToMinor(total.amount, currency),
      currency,
      reference: { ...reference, orderId: paymentId },
      payload: order,
    };
  }

  /**
   * A captured order is refunded; one not captured yet is cancelled for the amount instead, which
   * gives the payer back the same. Both carry your `refundReference` as Tamara's idempotency key,
   * so sending the refund again after no answer is safe.
   */
  async refund(input: RefundInput): Promise<RefundResult> {
    const orderId = input.reference.orderId;
    if (!orderId) {
      throw new PaymentError('REFUND_FAILED', this.provider, 'the reference has no order id');
    }
    const order = await this.order(orderId);
    const currency = (input.currency ?? DEFAULT_CURRENCY).toUpperCase();
    const total = { amount: Number(toDecimalAmount(input.amount, currency)), currency };
    const captured = decimalToMinor(record(order, 'captured_amount').amount, currency) ?? 0;
    const idempotency = { 'x-idempotency-key': input.refundReference };
    const { status, ok, body } =
      captured > 0
        ? await this.call(
            `/payments/simplified-refund/${encodeURIComponent(orderId)}`,
            {
              total_amount: total,
              comment: `Refund ${input.refundReference}`,
              merchant_refund_id: input.refundReference,
            },
            idempotency,
          )
        : await this.call(
            `/orders/${encodeURIComponent(orderId)}/cancel`,
            { total_amount: total },
            idempotency,
          );
    const id = text(isRecord(body) ? (body.refund_id ?? body.cancel_id) : undefined);
    if (!ok || !id) {
      throw refusal(
        this.provider,
        ok ? 'PAYMENT_PROVIDER_UNREACHABLE' : 'REFUND_FAILED',
        ok ? 'did not say what became of the refund: send it again' : 'refused the refund',
        status,
        body,
        tamaraSaid,
      );
    }
    return { id, status: 'succeeded' };
  }

  async verifyWebhook(
    rawBody: Buffer | string,
    headers: WebhookHeaders,
  ): Promise<PaymentEvent | null> {
    const authorization = header(headers, 'authorization') ?? '';
    const token = /^Bearer\s+(.+)$/i.exec(authorization)?.[1]?.trim();
    const notice = jsonObject(rawBody);
    if (!notice || !token || !this.tokenIsTamaras(token)) return null;
    const type = text(notice.event_type) ?? '';
    const orderId = text(notice.order_id);
    if (!orderId || NOT_ABOUT_PAYING.has(type)) {
      return {
        eventId: `${type || 'notice'}:${orderId ?? ''}`,
        eventType: type,
        outcome: 'ignored',
        payload: notice,
      };
    }
    // The token does not cover the content: the order itself is asked for.
    return this.lookup(orderId);
  }

  /** An HS256 token signed with the notification token, and not expired. */
  private tokenIsTamaras(token: string): boolean {
    const key = this.config.notificationToken;
    const [head, claims, signature] = token.split('.');
    if (!key || !head || !claims || signature === undefined) return false;
    const expected = hmacSha256(key, `${head}.${claims}`, 'base64')
      .replace(/=+$/, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');
    if (!sameSecret(signature, expected)) return false;
    const decoded = (part: string): Record<string, unknown> =>
      jsonObject(Buffer.from(part, 'base64url')) ?? {};
    if (decoded(head).alg !== 'HS256') return false;
    const exp = decoded(claims).exp;
    const now = (this.config.now ?? (() => new Date()))().getTime() / 1000;
    return typeof exp !== 'number' || exp > now;
  }

  private async order(orderId: string): Promise<Record<string, unknown>> {
    const { status, ok, body } = await this.call(`/orders/${encodeURIComponent(orderId)}`);
    if (!ok || !isRecord(body) || !text(body.status)) {
      throw refusal(
        this.provider,
        'PAYMENT_PROVIDER_ERROR',
        'did not say what became of it',
        status,
        body,
        tamaraSaid,
      );
    }
    return body;
  }

  private async call(path: string, json?: unknown, headers: Record<string, string> = {}) {
    if (!this.config.apiToken) {
      throw new PaymentError('PAYMENT_NOT_CONFIGURED', this.provider, 'needs its API token');
    }
    return callProvider(this.provider, this.config, `${this.host}${path}`, {
      headers: { authorization: `Bearer ${this.config.apiToken}`, ...headers },
      json,
      credentials: 'the API token',
      said: tamaraSaid,
    });
  }
}

function tamaraSaid(body: unknown): string | undefined {
  if (!isRecord(body)) return undefined;
  const errors = Array.isArray(body.errors) ? body.errors.filter(isRecord) : [];
  return (
    [text(body.message), ...errors.map((error) => text(error.error_code))]
      .filter(Boolean)
      .join(' ') || undefined
  );
}
