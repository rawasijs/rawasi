import { DEFAULT_CURRENCY } from '@rawasi/shared';

/**
 * What a provider needs later about one payment (HyperPay: the method whose entity took it, then
 * the payment id a refund needs). Keep it with the payment, in a JSON column, pass it back to
 * `lookup` and `refund`, and take the newer one from every event that brings one.
 */
export type PaymentReference = Record<string, string>;

export interface PaymentCustomer {
  email?: string;
  givenName?: string;
  surname?: string;
}

export interface BillingAddress {
  street1?: string;
  city?: string;
  state?: string;
  /** ISO 3166 alpha-2: `SA`. */
  country?: string;
  postcode?: string;
}

export interface CreatePaymentInput {
  /** Minor units, VAT included: halalas for SAR (`22450` is 224.50). */
  amount: number;
  /** ISO 4217; `SAR` when left out. */
  currency?: string;
  /**
   * Your own number for what is paid (an order, an invoice, a booking): how the payment is found
   * in the provider's dashboard.
   */
  orderReference: string;
  /** The provider's method. HyperPay: `mada` (the default) or `card` (Visa and Mastercard). */
  method?: string;
  /** Who pays and where they live, which 3-D Secure 2 asks for. Leave out what you do not have. */
  customer?: PaymentCustomer;
  billing?: BillingAddress;
}

/** A card form the provider draws on your own page, so card data never reaches your server. */
export interface PaymentWidget {
  /** `<script src>`; it names the payment. */
  scriptUrl: string;
  /** The script's Subresource Integrity hash: `integrity` with `crossorigin="anonymous"`. */
  integrity: string | null;
  /** The brands the form offers (HyperPay's `data-brands`). */
  brands: string;
}

export interface PaymentSession {
  /** The provider's id for the payment (HyperPay: the checkout id). Webhooks and lookups name it. */
  id: string;
  /** Keep it with the payment: `lookup` and `refund` need it. */
  reference: PaymentReference;
  /** The provider's card form for your pay page (HyperPay). */
  widget?: PaymentWidget;
}

/**
 * `succeeded`: the money is taken. `failed`: declined; the payer may try again with a new payment.
 * `pending`: not known yet; ask again later. `ignored`: about something else (a refund notice, a
 * test ping): acknowledge it and do nothing.
 */
export type PaymentOutcome = 'succeeded' | 'failed' | 'pending' | 'ignored';

/** What a provider says about a payment, from a webhook or from asking it. */
export interface PaymentEvent {
  /** One per attempt and status. Record it and act on each one once: webhooks are sent again. */
  eventId: string;
  /** The provider's own code or type, for the log (HyperPay: the result code). */
  eventType: string;
  /** The payment it is about: the session's `id`. Absent for an event about no payment. */
  paymentId?: string;
  outcome: PaymentOutcome;
  /**
   * What the provider says it took, in minor units: check it against the payment with
   * `amountMatches`. Absent when it does not say.
   */
  amount?: number;
  currency?: string;
  /** Replaces the reference you kept: it has what a refund will need. */
  reference?: PaymentReference;
  /** The provider's body, for your log. It may hold a card's last digits, never its number. */
  payload: Record<string, unknown>;
}

export interface RefundInput {
  /** The payment's reference, as kept after it succeeded. */
  reference: PaymentReference;
  /** Minor units; less than the payment for a partial refund. */
  amount: number;
  currency?: string;
  /** Your own id for this refund, unique: how it is found in the provider's dashboard. */
  refundReference: string;
}

export interface RefundResult {
  /** The provider's id for the refund. */
  id: string;
  /** `pending`: accepted and not settled yet. */
  status: 'succeeded' | 'pending';
}

/** Request headers as Node gives them; names are matched without regard to case. */
export type WebhookHeaders = Record<string, string | string[] | undefined>;

/**
 * One payment provider. Build it per call from the project's settings, so a key changed there
 * takes effect at once.
 */
export interface PaymentProvider {
  readonly provider: string;
  createPayment(input: CreatePaymentInput): Promise<PaymentSession>;
  /**
   * What became of a payment, asked with your own credentials: the answer to act on when the
   * payer comes back. Their return to your page proves nothing.
   */
  lookup(paymentId: string, reference?: PaymentReference): Promise<PaymentEvent>;
  refund(input: RefundInput): Promise<RefundResult>;
  /**
   * The event a webhook carries, or null when it cannot be verified: answer 401 and believe none
   * of it. Pass the raw body exactly as it came.
   */
  verifyWebhook(rawBody: Buffer | string, headers: WebhookHeaders): PaymentEvent | null;
}

export const PAYMENT_ERROR_CODES = {
  /** The provider has no token, or no entity for the method asked for. */
  PAYMENT_NOT_CONFIGURED: 'PAYMENT_NOT_CONFIGURED',
  /** The provider refused, or answered without saying what happened. */
  PAYMENT_PROVIDER_ERROR: 'PAYMENT_PROVIDER_ERROR',
  /** No answer: unreachable, too slow, busy (429) or failing (5xx). Safe to try again. */
  PAYMENT_PROVIDER_UNREACHABLE: 'PAYMENT_PROVIDER_UNREACHABLE',
  /** The provider refused the refund, or the reference has nothing to refund. */
  REFUND_FAILED: 'REFUND_FAILED',
  /**
   * The refund was sent and no answer came: it may have been made. Check the provider's dashboard
   * before sending it again, never retry it blindly.
   */
  REFUND_OUTCOME_UNKNOWN: 'REFUND_OUTCOME_UNKNOWN',
} as const;

export type PaymentErrorCode = (typeof PAYMENT_ERROR_CODES)[keyof typeof PAYMENT_ERROR_CODES];

/**
 * A provider refused, failed or is not set up. The message never holds a credential. Add
 * `PAYMENT_ERROR_CODES` to the project's error codes and turn `code` into its API error.
 * `retriable`: the same call may be made again.
 */
export class PaymentError extends Error {
  readonly retriable: boolean;

  constructor(
    readonly code: PaymentErrorCode,
    readonly provider: string,
    readonly reason: string,
  ) {
    super(`${provider}: ${reason}`);
    this.name = 'PaymentError';
    this.retriable = code === PAYMENT_ERROR_CODES.PAYMENT_PROVIDER_UNREACHABLE;
  }
}

/**
 * Whether the provider took what the payment was for. A payment of another amount or currency does
 * not pay for it, whatever the provider calls it; what the event does not say is not held against it.
 */
export function amountMatches(
  event: Pick<PaymentEvent, 'amount' | 'currency'>,
  expected: { amount: number; currency?: string },
): boolean {
  if (event.amount !== undefined && event.amount !== expected.amount) return false;
  return (
    event.currency === undefined ||
    event.currency.toUpperCase() === (expected.currency ?? DEFAULT_CURRENCY).toUpperCase()
  );
}
