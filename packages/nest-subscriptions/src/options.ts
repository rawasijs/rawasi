import type {
  PaymentCustomer,
  PaymentProvider,
  PaymentReference,
  SavedCard,
} from '@rawasi/payments';
import type { InvoiceLine, Plan, Subscription, SubscriptionStatus } from '@rawasi/subscriptions';

/** Why an invoice was made: the first period, a renewal, or an upgrade's days left. */
export type SubscriptionInvoiceReason = 'subscribe' | 'renewal' | 'change';
/** `open` waits for payment; `void` was left unpaid when the subscription ended. */
export type SubscriptionInvoiceStatus = 'open' | 'paid' | 'void';

/** A subscription as kept: the state @rawasi/subscriptions works on, whose it is, and its card. */
export interface StoredSubscription extends Subscription {
  id: string;
  /** Who pays: a user, an organization; your own id for them. */
  subscriberId: string;
  /** The card renewals are charged to; null: each invoice waits for a payment by link. */
  card: SavedCard | null;
  createdAt: Date;
}

export interface StoredInvoice {
  id: string;
  subscriptionId: string;
  subscriberId: string;
  reason: SubscriptionInvoiceReason;
  /** Its lines, VAT included: issue your tax invoice (ZATCA) from them once it is paid. */
  lines: InvoiceLine[];
  total: number;
  vat: number;
  status: SubscriptionInvoiceStatus;
  /** The latest payment made for it (a payment page, a kept card's charge); once paid, the one that paid it. */
  paymentId: string | null;
  /** That payment's reference: what a refund needs. */
  paymentReference: PaymentReference | null;
  /** Failed attempts to collect it: kept-card charges the gateway refused, or no card to charge. */
  attempts: number;
  /**
   * Set when a kept card's charge is still pending at the gateway, or got no answer from one that
   * does not dedupe a repeat (PayTabs): its webhook settles it, or a person checks the gateway's
   * dashboard and resolves it. The daily run leaves it alone meanwhile.
   */
  attention: string | null;
  createdAt: Date;
  paidAt: Date | null;
}

/** How a payment was made for an invoice: by the payer on the gateway's page, or a kept card's charge. */
export type SubscriptionPaymentKind = 'checkout' | 'charge';
/** What became of a payment: each is acted on once, however often the gateway tells of it. */
export type SubscriptionPaymentOutcome = 'pending' | 'succeeded' | 'failed';

/** A payment made at the gateway for an invoice, so its webhook finds the invoice. */
export interface StoredPayment {
  /** The gateway's payment id (the session's `id`). */
  id: string;
  invoiceId: string;
  /** The gateway it was made at (`PaymentProvider.provider`); a payment kept without it is the current one's. */
  provider?: string | null;
  kind: SubscriptionPaymentKind;
  outcome: SubscriptionPaymentOutcome;
  /** What the gateway gave back with it: what a lookup and a refund need. */
  reference: PaymentReference | null;
  createdAt: Date;
}

/** Persistence; the Prisma and TypeORM templates implement it. */
export interface SubscriptionStore {
  create(subscription: StoredSubscription): Promise<void>;
  find(id: string): Promise<{ subscription: StoredSubscription; version: number } | null>;
  /** The subscriber's newest subscription, whatever its status. */
  findBySubscriber(
    subscriberId: string,
  ): Promise<{ subscription: StoredSubscription; version: number } | null>;
  /** False when someone saved it since it was read: read again and retry. */
  save(subscription: StoredSubscription, expectedVersion: number): Promise<boolean>;
  /**
   * Up to `limit` subscriptions the daily run has work for on `today`, ordered by id, after
   * `afterId`: active or trialing ones whose `periodEnd` has come, active or past due ones whose
   * `retryOn` has (`dueAction`).
   */
  due(today: string, afterId: string | null, limit: number): Promise<StoredSubscription[]>;
  /** Every subscription, newest first, for the people who run the service. */
  list(q: {
    page: number;
    limit: number;
    status?: SubscriptionStatus;
  }): Promise<{ data: StoredSubscription[]; total: number }>;
  createInvoice(invoice: StoredInvoice): Promise<void>;
  findInvoice(id: string): Promise<StoredInvoice | null>;
  /** Remembers a payment made for an invoice; false when one with its id is kept already. */
  addPayment(payment: StoredPayment): Promise<boolean>;
  findPayment(id: string): Promise<StoredPayment | null>;
  /** Records how a pending payment ended: false when it had ended already (act on it only once). */
  settlePayment(id: string, outcome: 'succeeded' | 'failed'): Promise<boolean>;
  /** The subscription's newest open invoice. */
  openInvoice(subscriptionId: string): Promise<StoredInvoice | null>;
  /** Saves it only while it still has `expectedStatus`: false when another call settled it first. */
  saveInvoice(invoice: StoredInvoice, expectedStatus: SubscriptionInvoiceStatus): Promise<boolean>;
  /** The subscriber's invoices, newest first. */
  invoices(
    subscriberId: string,
    q: { page: number; limit: number },
  ): Promise<{ data: StoredInvoice[]; total: number }>;
}

export interface InvoiceEvent {
  invoice: StoredInvoice;
  subscription: StoredSubscription;
}

export interface SubscriptionsModuleOptions {
  store: SubscriptionStore;
  /** Every plan, those no longer sold too (their subscriptions still renew). */
  plans: readonly Plan[];
  /** The gateway, built per call from your settings so a changed key takes effect at once. */
  provider: () => PaymentProvider | Promise<PaymentProvider>;
  /**
   * The gateways used before this one, where the gateway may be changed while the app runs. What
   * was started at one of them is asked about there and its webhooks are still taken, so no payment
   * on its way is lost; nothing new is charged there.
   */
  earlierProviders?: () => readonly PaymentProvider[] | Promise<readonly PaymentProvider[]>;
  /**
   * Who pays for the request's user. Default: the user (`user.userId ?? user.id`). Subscriptions
   * per organization: the organization the request acts in, `(_user, request) =>
   * organizationOf(request).id` with @rawasi/nest-organizations.
   */
  subscriberOf?: (user: unknown, request: unknown) => string | null | Promise<string | null>;
  /** What the gateway asks to know of the payer (Tap: the name, and the email or mobile). */
  payerOf?: (
    subscriberId: string,
  ) => PaymentCustomer | undefined | Promise<PaymentCustomer | undefined>;
  /**
   * Your page a payer comes back to from the gateway, for an invoice. Kept-card charges carry it
   * too: Moyasar and Tap ask for one though nobody comes.
   */
  returnUrl: (invoice: StoredInvoice) => string;
  /** Your webhook URL, for gateways that take it with each payment (Tap, PayTabs, Geidea). */
  webhookUrl?: string;
  /** Days after each failed renewal charge to try again; then it is canceled. Default 1, 3, 7. */
  retryDays?: readonly number[];
  /** An invoice was paid: issue the tax invoice from its lines. Keep it idempotent. */
  onInvoicePaid?: (e: InvoiceEvent) => Promise<void> | void;
  /** An invoice needs the payer (no kept card, or its charge failed): send them the way to pay it. */
  onInvoiceDue?: (e: InvoiceEvent) => Promise<void> | void;
  /** The status changed: active, past due, canceled. */
  onStatusChange?: (e: {
    subscription: StoredSubscription;
    previous: SubscriptionStatus;
  }) => Promise<void> | void;
  now?: () => Date;
}

export const SUBSCRIPTIONS_OPTIONS = Symbol('SUBSCRIPTIONS_OPTIONS');

/** Error codes the module answers with; add them to the project's ERROR_CODES and locales. */
export const SUBSCRIPTIONS_ERROR_CODES = {
  /** The subscriber already has a subscription that has not ended. */
  SUBSCRIPTION_EXISTS: 'SUBSCRIPTION_EXISTS',
  /** A route or feature that needs a subscription with access (402). */
  SUBSCRIPTION_REQUIRED: 'SUBSCRIPTION_REQUIRED',
  /** The plan does not open this feature (403). */
  PLAN_FEATURE_MISSING: 'PLAN_FEATURE_MISSING',
  /** The invoice is paid or void. */
  INVOICE_NOT_OPEN: 'INVOICE_NOT_OPEN',
  /** The gateway refused or did not answer (its own words are in the log). */
  PAYMENT_UNAVAILABLE: 'PAYMENT_UNAVAILABLE',
  /** No gateway is set up, or it refused the keys (503): @rawasi/payments' own code. */
  PAYMENT_NOT_CONFIGURED: 'PAYMENT_NOT_CONFIGURED',
} as const;
