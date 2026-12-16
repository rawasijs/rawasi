import { DEFAULT_CURRENCY } from '@rawasi/shared';

/**
 * What a provider needs later about one payment: the ids `lookup` and `refund` take (HyperPay: the
 * method and the payment id; Tamara: the order id). Keep it with the payment, in a JSON column,
 * pass it back to `lookup` and `refund`, and merge into it the `reference` of every event that
 * brings one: `{ ...kept, ...event.reference }`.
 */
export type PaymentReference = Record<string, string>;

export interface PaymentCustomer {
  email?: string;
  givenName?: string;
  surname?: string;
  /**
   * A mobile number. Saudi numbers may be written any way people write them (`0551234567`,
   * `+966 55 123 4567`); each provider gets the form it takes. Tabby and Tamara need it.
   */
  phone?: string;
}

/** An address. Leave out what you do not have. */
export interface PaymentAddress {
  street1?: string;
  street2?: string;
  city?: string;
  /** The region or province: `Riyadh`. */
  state?: string;
  /** ISO 3166 alpha-2: `SA`. */
  country?: string;
  postcode?: string;
}

/** One line of what is paid for. Tabby and Tamara need the lines; the others do not use them. */
export interface PaymentItem {
  /** Your id for it: the SKU or the product's id. */
  reference: string;
  name: string;
  /** A whole number, one or more. */
  quantity: number;
  /** Minor units for one, VAT included. */
  unitAmount: number;
  /** A broad category: `Electronics`, `Clothes`. Tabby needs one for every line. */
  category?: string;
  imageUrl?: string;
  url?: string;
}

/** What you know of the payer with you. Tabby and Tamara weigh it before they offer to split. */
export interface BuyerHistory {
  /** When they registered with you: an ISO 8601 instant. */
  registeredAt: string;
  /** How many orders they paid before this one. */
  paidOrders: number;
  /** When their first and their last paid order were: ISO 8601 instants. */
  firstPaidAt?: string;
  lastPaidAt?: string;
}

export interface CreatePaymentInput {
  /** Minor units, VAT included: halalas for SAR (`22450` is 224.50). */
  amount: number;
  /** ISO 4217; `SAR` when left out. */
  currency?: string;
  /**
   * Your own number for what is paid (an order, an invoice, a booking): how the payment is found
   * in the provider's dashboard. A payer may try again with a new payment under the same number.
   */
  orderReference: string;
  /** What is paid for, in a few words the payer sees on the provider's page: `Order 1042`. */
  description?: string;
  /**
   * Your page the provider sends the payer back to, paid or not. Every provider with its own
   * payment page needs it. Coming back proves nothing: ask with `lookup` there.
   */
  returnUrl?: string;
  /** Where a payer who cancels goes, where the provider tells cancel from failure; `returnUrl` when left out. */
  cancelUrl?: string;
  /**
   * Your webhook, for providers that take it with each payment (Tap, PayTabs, Geidea; Geidea needs
   * it). The others take it once, in their dashboard.
   */
  webhookUrl?: string;
  /** The language of the provider's page: `ar` (the default) or `en`. */
  locale?: 'ar' | 'en';
  /**
   * The provider's own method, to offer only that one: HyperPay `mada` (the default) or `card`;
   * Moyasar `creditcard`, `applepay`, `stcpay`; Tap a source id (`src_sa.mada`); PayTabs a payment
   * method (`mada`); APS a payment option (`MADA`). Every method the account has when left out,
   * except HyperPay.
   */
  method?: string;
  /** Who pays. 3-D Secure 2 asks for it; Tap, Tabby, Tamara and APS need parts of it. */
  customer?: PaymentCustomer;
  billing?: PaymentAddress;
  /** Where the order goes. Tabby needs it. */
  shipping?: PaymentAddress;
  /** What is paid for, line by line. Tabby and Tamara need them. */
  items?: PaymentItem[];
  /** The VAT inside `amount`, in minor units; Tabby and Tamara show it. 0 when left out. */
  vatAmount?: number;
  /** The shipping inside `amount`, in minor units. 0 when left out. */
  shippingAmount?: number;
  /** The payer's history with you. Tabby and Tamara need it. */
  history?: BuyerHistory;
  /**
   * Keep the card, to charge it later without the payer (`chargeSavedCard`: a subscription's
   * renewals). The payer must agree: say so on your page before sending them. Tap and PayTabs keep
   * it from their page, once the account has it turned on (Tap's Save Card, PayTabs' Recurring
   * mode), and the event of the paid payment carries it as `savedCard`. Moyasar keeps it from its
   * payment form on your own page instead (`Moyasar.savedCard`). The others refuse it.
   */
  saveCard?: boolean;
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

/** A form the payer's browser posts to the provider's page: hidden fields, sent as they are. */
export interface PaymentForm {
  /** The form's `action`; its method is POST. */
  action: string;
  fields: Record<string, string>;
}

export interface PaymentSession {
  /**
   * The id this payment goes by: webhooks and `lookup` name it. The provider's own id where it
   * has one before the payer pays; otherwise one made here and carried by the provider.
   */
  id: string;
  /** Keep it with the payment: `lookup` and `refund` need it. */
  reference: PaymentReference;
  /** The provider's payment page: send the payer there. */
  redirectUrl?: string;
  /** A form to post to the provider's page instead (APS): render it and submit it. */
  form?: PaymentForm;
  /** The provider's card form for your own pay page (HyperPay). */
  widget?: PaymentWidget;
}

/**
 * `succeeded`: the money is taken. A payment you refunded later still says so: refunds are yours,
 * made with `refund`. `failed`: declined, cancelled or expired; the payer may try again with a new
 * payment. `pending`: not known yet; ask again later. `ignored`: about something else (a refund
 * notice, a test ping): acknowledge it and do nothing.
 */
export type PaymentOutcome = 'succeeded' | 'failed' | 'pending' | 'ignored';

/** What a provider says about a payment, from a webhook or from asking it. */
export interface PaymentEvent {
  /** One per attempt and status. Record it and act on each one once: webhooks are sent again. */
  eventId: string;
  /** The provider's own code or status, for the log. */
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
  /** Merge it into the reference you kept: it has what a refund will need. */
  reference?: PaymentReference;
  /** The card kept with this payment (`saveCard`), once it succeeded: keep it with the payer. */
  savedCard?: SavedCard;
  /** The provider's body, for your log. It may hold a card's last digits, never its number. */
  payload: Record<string, unknown>;
}

/**
 * A card the payer agreed to keep with a provider, to be charged again without them. The
 * provider's ids, never the card's number: keep it with the payer, in a JSON column. Only the
 * provider that holds it can charge it.
 */
export interface SavedCard {
  provider: string;
  /**
   * The provider's ids for it. Moyasar: the token; Tap: the customer, the card and the payment
   * agreement; PayTabs: the token and the payment that made it.
   */
  reference: Record<string, string>;
  /** For the payer to recognise it: `VISA`, `MADA`. */
  brand?: string;
  /** The card number's last four digits. */
  last4?: string;
  expiryMonth?: number;
  /** Four digits. */
  expiryYear?: number;
}

export interface SavedCardChargeInput {
  card: SavedCard;
  /** Minor units, VAT included. */
  amount: number;
  /** ISO 4217; `SAR` when left out. */
  currency?: string;
  /**
   * Your own id for this charge, new for each charge (an invoice and its attempt): how it is found
   * in the provider's dashboard. Moyasar and Tap take it as an idempotency key, so after no answer
   * the charge may be sent again with the same id; PayTabs does not (`CHARGE_OUTCOME_UNKNOWN`).
   */
  chargeReference: string;
  /** What the charge is for, in a few words: `Pro plan, January`. */
  description?: string;
  /** The page a payer would come back to. Moyasar and Tap ask for one, though nobody comes. */
  returnUrl?: string;
  /** The payer. Tap needs their given name, and their email or Saudi mobile. */
  customer?: PaymentCustomer;
}

/** A provider that charges a kept card without the payer present: Moyasar, Tap and PayTabs. */
export interface SavedCardCharges {
  /**
   * Whether `createPayment` keeps the card with `saveCard` (Tap, PayTabs). Moyasar keeps it from
   * its payment form on your page instead (`Moyasar.savedCard`).
   */
  readonly keepsCardOnPaymentPage: boolean;
  /**
   * Charges the card, the payer absent (merchant-initiated). The event is the charge's outcome:
   * `succeeded`; `failed` (declined: the card stays kept; try again another day, or ask the payer
   * for another card); or `pending` (ask with `lookup` later). Its `reference` is what `refund` and
   * `lookup` take.
   */
  chargeSavedCard(input: SavedCardChargeInput): Promise<PaymentEvent>;
  /** Removes the card at the provider: the payer removed it, or left. One already gone is fine. */
  deleteSavedCard(card: SavedCard): Promise<void>;
}

/** Whether `provider` charges kept cards. */
export function chargesSavedCards(
  provider: PaymentProvider,
): provider is PaymentProvider & SavedCardCharges {
  const charges = provider as Partial<SavedCardCharges>;
  return (
    typeof charges.chargeSavedCard === 'function' && typeof charges.deleteSavedCard === 'function'
  );
}

export interface RefundInput {
  /** The payment's reference, as kept after it succeeded. */
  reference: PaymentReference;
  /** Minor units; less than the payment for a partial refund. */
  amount: number;
  currency?: string;
  /**
   * Your own id for this refund, unique: how it is found in the provider's dashboard. Where the
   * provider treats a repeat as the same refund (Tap, Tabby, Tamara), sending it again with the
   * same id is safe.
   */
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
   * payer comes back. Their return to your page proves nothing. A buy-now-pay-later payment the
   * payer approved is taken here (Tabby: captured; Tamara: authorised), so it reads `succeeded`.
   */
  lookup(paymentId: string, reference?: PaymentReference): Promise<PaymentEvent>;
  refund(input: RefundInput): Promise<RefundResult>;
  /**
   * The event a webhook brings, or null when it is not the provider's: answer 401 and believe none
   * of it. Pass the raw body exactly as it came. Where the provider's webhook does not vouch for
   * its own content (Moyasar, Tabby, Tamara, Geidea), the provider is asked, so the event is its
   * answer, not the webhook's word.
   */
  verifyWebhook(rawBody: Buffer | string, headers: WebhookHeaders): Promise<PaymentEvent | null>;
}

export const PAYMENT_ERROR_CODES = {
  /** The provider has no key, no entity for the method, or refused the credentials. */
  PAYMENT_NOT_CONFIGURED: 'PAYMENT_NOT_CONFIGURED',
  /** The provider needs details this payment does not have (Tabby: the payer's phone, the lines). */
  PAYMENT_DETAILS_MISSING: 'PAYMENT_DETAILS_MISSING',
  /** The provider will not take it from this payer (Tabby's check before its page): offer another way. */
  PAYMENT_DECLINED: 'PAYMENT_DECLINED',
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
  /**
   * A kept card's charge was sent and no answer came: it may have been taken. Check the provider's
   * dashboard before charging again, never retry it blindly.
   */
  CHARGE_OUTCOME_UNKNOWN: 'CHARGE_OUTCOME_UNKNOWN',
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
