import { randomUUID } from 'node:crypto';
import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { AppError } from '@rawasi/nest-common';
import {
  amountMatches,
  chargesSavedCards,
  PaymentError,
  type PaymentEvent,
  type PaymentProvider,
  type PaymentSession,
  type SavedCard,
  type WebhookHeaders,
} from '@rawasi/payments';
import { BASE_ERROR_CODES, businessToday } from '@rawasi/shared';
import {
  cancel,
  changePlan,
  DEFAULT_RETRY_DAYS,
  dueAction,
  hasAccess,
  hasFeature,
  paymentDeferred,
  paymentFailed,
  paymentSucceeded,
  renew,
  resume,
  subscribe,
  SubscriptionError,
  type Discount,
  type Plan,
  type PlanChoice,
  type SubscriptionChange,
  type SubscriptionInvoice,
  type SubscriptionStatus,
} from '@rawasi/subscriptions';
import {
  SUBSCRIPTIONS_ERROR_CODES,
  SUBSCRIPTIONS_OPTIONS,
  type StoredInvoice,
  type StoredPayment,
  type StoredSubscription,
  type SubscriptionInvoiceReason,
  type SubscriptionsModuleOptions,
} from './options';

const RETRIES = 3;
const DUE_BATCH = 50;

/** What the subscriber sees: the subscription, its plan, the invoice to pay, and whether they may use it. */
export interface SubscriptionSummary {
  subscription: StoredSubscription | null;
  plan: Plan | null;
  openInvoice: StoredInvoice | null;
  access: boolean;
}

/** What one daily run did. */
export interface DueRun {
  renewed: number;
  paid: number;
  failed: number;
  ended: number;
}

function fromSubscriptionError(e: SubscriptionError): AppError {
  const conflict = e.code === 'SUBSCRIPTION_ENDED' || e.code === 'SUBSCRIPTION_NOT_CHANGEABLE';
  return AppError.of(conflict ? HttpStatus.CONFLICT : HttpStatus.BAD_REQUEST, e.code, e.message);
}

function fromPaymentError(e: PaymentError): AppError {
  if (e.code === 'PAYMENT_DETAILS_MISSING') {
    return AppError.of(HttpStatus.BAD_REQUEST, e.code, e.message);
  }
  if (e.code === 'PAYMENT_NOT_CONFIGURED') {
    return AppError.of(HttpStatus.SERVICE_UNAVAILABLE, e.code, 'Payments are not set up yet');
  }
  if (e.code === 'PAYMENT_DECLINED')
    return AppError.of(HttpStatus.PAYMENT_REQUIRED, e.code, e.message);
  return AppError.of(
    e.retriable ? HttpStatus.SERVICE_UNAVAILABLE : HttpStatus.BAD_GATEWAY,
    SUBSCRIPTIONS_ERROR_CODES.PAYMENT_UNAVAILABLE,
    'The payment gateway did not take it; try again later',
  );
}

/** Runs `fn`, turning the core's and the gateway's errors into API errors. */
async function answer<T>(fn: () => T | Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof SubscriptionError) throw fromSubscriptionError(e);
    if (e instanceof PaymentError) throw fromPaymentError(e);
    throw e;
  }
}

const notFound = (what: string) =>
  AppError.of(HttpStatus.NOT_FOUND, BASE_ERROR_CODES.NOT_FOUND, `${what} not found`);

/** Subscriptions for the module's routes, the daily run and the project's own services. */
@Injectable()
export class SubscriptionsService {
  private readonly logger = new Logger(SubscriptionsService.name);

  constructor(
    @Inject(SUBSCRIPTIONS_OPTIONS) private readonly options: SubscriptionsModuleOptions,
  ) {}

  private now(): Date {
    return (this.options.now ?? (() => new Date()))();
  }

  /** Today in Riyadh: the day periods and retries are counted in. */
  today(): string {
    return businessToday(this.now());
  }

  plans(): readonly Plan[] {
    return this.options.plans;
  }

  /** Who pays for the request's user; 401 when nobody is signed in. */
  async subscriberOf(user: unknown, request?: unknown): Promise<string> {
    const id = this.options.subscriberOf
      ? await this.options.subscriberOf(user, request)
      : (() => {
          const u = (user ?? {}) as { id?: string; userId?: string };
          return u.userId ?? u.id ?? null;
        })();
    if (!id) {
      throw AppError.of(
        HttpStatus.UNAUTHORIZED,
        BASE_ERROR_CODES.UNAUTHENTICATED,
        'Sign in to continue',
      );
    }
    return id;
  }

  async summary(subscriberId: string): Promise<SubscriptionSummary> {
    const found = await this.options.store.findBySubscriber(subscriberId);
    if (!found) return { subscription: null, plan: null, openInvoice: null, access: false };
    const { subscription } = found;
    return {
      subscription,
      plan: this.options.plans.find((p) => p.key === subscription.plan) ?? null,
      openInvoice: await this.options.store.openInvoice(subscription.id),
      access: hasAccess(subscription, this.today()),
    };
  }

  /** Whether the subscriber may use the service today, and on which plan. */
  async access(subscriberId: string): Promise<{ allowed: boolean; plan: Plan | null }> {
    const { access, plan } = await this.summary(subscriberId);
    return { allowed: access, plan };
  }

  /** Whether the subscriber's plan opens `feature` today. */
  async hasFeature(subscriberId: string, feature: string): Promise<boolean> {
    const { allowed, plan } = await this.access(subscriberId);
    return allowed && plan !== null && hasFeature(plan, feature);
  }

  /**
   * Subscribes: `trialing` with nothing to pay, or `incomplete` with the first invoice to pay on
   * the gateway's page (`checkout`). One subscription at a time: an ended one may be followed, with
   * no second trial (cancelling and subscribing again would make it endless) unless `trial` is true.
   */
  async subscribe(
    subscriberId: string,
    choice: PlanChoice,
    options: { trial?: boolean; discount?: Discount | null } = {},
  ): Promise<{ subscription: StoredSubscription; invoice: StoredInvoice | null }> {
    const current = await this.options.store.findBySubscriber(subscriberId);
    if (current && current.subscription.status !== 'canceled') {
      throw AppError.conflict(
        SUBSCRIPTIONS_ERROR_CODES.SUBSCRIPTION_EXISTS,
        'There is a subscription already: change its plan instead',
      );
    }
    const started = await answer(() =>
      subscribe(this.options.plans, choice, {
        today: this.today(),
        ...options,
        trial: options.trial ?? !current,
      }),
    );
    const subscription: StoredSubscription = {
      ...started.subscription,
      id: randomUUID(),
      subscriberId,
      card: null,
      createdAt: this.now(),
    };
    await this.options.store.create(subscription);
    const invoice = started.invoice
      ? await this.keepInvoice(subscription, started.invoice, 'subscribe')
      : null;
    return { subscription, invoice };
  }

  /**
   * Changes plan, interval or quantity: a dearer choice now, its days left charged to the kept card
   * (or left to pay on the gateway's page); a cheaper one or another interval at the period's end.
   * Refused while an invoice is open: what was asked for before is paid first.
   */
  async changePlan(
    subscriberId: string,
    choice: PlanChoice,
  ): Promise<{ subscription: StoredSubscription; invoice: StoredInvoice | null }> {
    const found = await this.options.store.findBySubscriber(subscriberId);
    if (found?.subscription.status === 'active') {
      if (await this.options.store.openInvoice(found.subscription.id))
        throw AppError.conflict(
          'SUBSCRIPTION_NOT_CHANGEABLE',
          'Pay the open invoice first, then change the plan',
        );
    }
    let made: SubscriptionChange<StoredSubscription> | undefined;
    const subscription = await this.updateBySubscriber(subscriberId, (s) => {
      made = changePlan(this.options.plans, s, choice, this.today());
      return made.subscription;
    });
    if (!made?.invoice) return { subscription, invoice: null };
    const invoice = await this.keepInvoice(subscription, made.invoice, 'change');
    if (invoice.status === 'open') await this.charge(subscription.id, invoice.id, this.today());
    return {
      subscription: (await this.options.store.find(subscription.id))?.subscription ?? subscription,
      invoice: (await this.options.store.findInvoice(invoice.id)) ?? invoice,
    };
  }

  /** Cancels at the period's end, or at once (what is left to pay then is void). */
  async cancel(
    subscriberId: string,
    options: { immediately?: boolean } = {},
  ): Promise<StoredSubscription> {
    const subscription = await this.updateBySubscriber(subscriberId, (s) =>
      cancel(s, this.today(), options),
    );
    if (subscription.status === 'canceled') await this.voidOpen(subscription.id);
    return subscription;
  }

  /** Takes back a cancellation at the period's end. */
  async resume(subscriberId: string): Promise<StoredSubscription> {
    return this.updateBySubscriber(subscriberId, (s) => resume(s));
  }

  /** Keeps a card for renewals: one from Moyasar's form, checked with `moyasar.savedCard(token)`. */
  async keepCard(subscriberId: string, card: SavedCard): Promise<StoredSubscription> {
    return this.updateBySubscriber(subscriberId, (s) => ({ ...s, card }));
  }

  /** Forgets the kept card, here and at the gateway; renewals then wait for a payment by link. */
  async removeCard(subscriberId: string): Promise<StoredSubscription> {
    const found = await this.options.store.findBySubscriber(subscriberId);
    if (!found) throw notFound('Subscription');
    const card = found.subscription.card;
    if (card) {
      const provider = await this.gatewayOf(card.provider);
      if (chargesSavedCards(provider) && provider.provider === card.provider) {
        await answer(() => provider.deleteSavedCard(card));
      }
    }
    return this.updateBySubscriber(subscriberId, (s) => ({ ...s, card: null }));
  }

  invoices(subscriberId: string, q: { page: number; limit: number }) {
    return this.options.store.invoices(subscriberId, q);
  }

  list(q: { page: number; limit: number; status?: SubscriptionStatus }) {
    return this.options.store.list(q);
  }

  /**
   * The gateway's page for an open invoice of the subscriber, keeping the card for renewals where
   * the gateway keeps it on its page. Send the payer to `redirectUrl` (or post `form`).
   */
  async checkout(
    subscriberId: string,
    invoiceId: string,
    options: { method?: string; locale?: 'ar' | 'en' } = {},
  ): Promise<PaymentSession> {
    const invoice = await this.openInvoiceOf(subscriberId, invoiceId);
    const provider = await this.options.provider();
    const session = await answer(async () =>
      provider.createPayment({
        amount: invoice.total,
        orderReference: invoice.id,
        description: `Subscription ${invoice.reason}`,
        returnUrl: this.options.returnUrl(invoice),
        ...(this.options.webhookUrl ? { webhookUrl: this.options.webhookUrl } : {}),
        ...(options.method ? { method: options.method } : {}),
        ...(options.locale ? { locale: options.locale } : {}),
        customer: await this.payer(subscriberId),
        saveCard: chargesSavedCards(provider) && provider.keepsCardOnPaymentPage,
      }),
    );
    await this.options.store.addPayment({
      id: session.id,
      invoiceId: invoice.id,
      provider: provider.provider,
      kind: 'checkout',
      outcome: 'pending',
      reference: session.reference,
      createdAt: this.now(),
    });
    await this.options.store.saveInvoice(
      { ...invoice, paymentId: session.id, paymentReference: session.reference },
      'open',
    );
    return session;
  }

  /** Asks the gateway about the invoice's latest payment: the payer is back from its page. */
  async confirm(subscriberId: string, invoiceId: string): Promise<StoredInvoice> {
    const invoice = await this.options.store.findInvoice(invoiceId);
    if (!invoice || invoice.subscriberId !== subscriberId) throw notFound('Invoice');
    if (invoice.status !== 'open' || !invoice.paymentId) return invoice;
    const payment = await this.options.store.findPayment(invoice.paymentId);
    if (!payment || payment.outcome !== 'pending') return invoice;
    const provider = await this.gatewayOf(payment.provider);
    const event = await answer(() => provider.lookup(payment.id, payment.reference ?? {}));
    return this.settle(invoice, payment, event, this.today());
  }

  /**
   * A gateway's webhook, with the raw body: `false` when it is not the gateway's (answer 401).
   * What it says of a payment made for an invoice is acted on once, however often it comes.
   */
  async webhook(rawBody: Buffer | string, headers: WebhookHeaders): Promise<boolean> {
    const believed = await answer(() => this.believed(rawBody, headers));
    if (!believed) return false;
    const { event, gateway } = believed;
    if (!event.paymentId) return true;
    const payment = await this.options.store.findPayment(event.paymentId);
    // A gateway speaks only of what was paid through it.
    if (payment?.provider && payment.provider !== gateway) return true;
    const invoice = payment && (await this.options.store.findInvoice(payment.invoiceId));
    if (payment && invoice) await this.settle(invoice, payment, event, this.today());
    return true;
  }

  /** The gateway something was made at: the current one, or the earlier one of that name. */
  private async gatewayOf(name: string | null | undefined): Promise<PaymentProvider> {
    const current = await this.options.provider();
    if (!name || name === current.provider) return current;
    const earlier = await this.options.earlierProviders?.();
    return earlier?.find((p) => p.provider === name) ?? current;
  }

  /**
   * What a webhook says, by the gateway it is from: the current one first, then those used before.
   * One that could not check it stops nobody else; its error is told when no one took it.
   */
  private async believed(
    rawBody: Buffer | string,
    headers: WebhookHeaders,
  ): Promise<{ event: PaymentEvent; gateway: string } | null> {
    let failure: unknown;
    const gateways = [
      await this.options.provider(),
      ...((await this.options.earlierProviders?.()) ?? []),
    ];
    for (const gateway of gateways) {
      try {
        const event = await gateway.verifyWebhook(rawBody, headers);
        if (event) return { event, gateway: gateway.provider };
      } catch (e) {
        failure ??= e;
      }
    }
    if (failure) throw failure as Error;
    return null;
  }

  /**
   * The daily run, on `today` (Riyadh): renews what has come to its renewal date, charging the
   * kept card, and tries failed charges again on their day. Run it once a day, on one instance.
   */
  async runDue(today: string = this.today()): Promise<DueRun> {
    const run: DueRun = { renewed: 0, paid: 0, failed: 0, ended: 0 };
    let afterId: string | null = null;
    for (;;) {
      const batch = await this.options.store.due(today, afterId, DUE_BATCH);
      if (batch.length === 0) return run;
      for (const subscription of batch) {
        afterId = subscription.id;
        try {
          await this.runOne(subscription.id, today, run);
        } catch (e) {
          this.logger.error(
            `The daily run failed for subscription ${subscription.id}`,
            e instanceof Error ? e.stack : String(e),
          );
        }
      }
    }
  }

  /**
   * A person checked the gateway about an invoice set aside: `paid`, or `unpaid`, which counts as
   * a failed attempt (tried again on the retry days, the payer asked to pay it).
   */
  async resolveInvoice(invoiceId: string, outcome: 'paid' | 'unpaid'): Promise<StoredInvoice> {
    const invoice = await this.options.store.findInvoice(invoiceId);
    if (!invoice) throw notFound('Invoice');
    if (invoice.status !== 'open') {
      throw AppError.conflict(
        SUBSCRIPTIONS_ERROR_CODES.INVOICE_NOT_OPEN,
        'The invoice is not open',
      );
    }
    const cleared = { ...invoice, attention: null };
    if (outcome === 'paid') return this.markPaid(cleared, null);
    await this.failed(invoice.subscriptionId, cleared, this.today());
    return (await this.options.store.findInvoice(invoiceId)) ?? cleared;
  }

  private async runOne(id: string, today: string, run: DueRun): Promise<void> {
    const found = await this.options.store.find(id);
    if (!found) return;
    const action = dueAction(found.subscription, today);
    if (action === 'retry') {
      const invoice = await this.options.store.openInvoice(id);
      // Nothing left to pay (paid by link, resolved by a person): back to active.
      if (!invoice) await this.update(id, (s) => paymentSucceeded(s));
      else if (!invoice.attention) await this.retry(id, invoice, today, run);
      return;
    }
    if (action !== 'renew') return;
    const next = renew(this.options.plans, found.subscription, today);
    if (!(await this.options.store.save(next.subscription, found.version))) return;
    await this.statusChanged(next.subscription, found.subscription.status);
    if (next.subscription.status === 'canceled') {
      await this.voidOpen(id);
      run.ended++;
      return;
    }
    run.renewed++;
    if (!next.invoice) return;
    const invoice = await this.keepInvoice(next.subscription, next.invoice, 'renewal');
    if (invoice.status === 'open') await this.charge(id, invoice.id, today, run);
    else run.paid++;
  }

  /**
   * The retry day of an open invoice: a kept card's charge still pending is asked about first,
   * anything else is charged again.
   */
  private async retry(id: string, invoice: StoredInvoice, today: string, run: DueRun) {
    const latest = invoice.paymentId
      ? await this.options.store.findPayment(invoice.paymentId)
      : null;
    if (latest?.kind !== 'charge' || latest.outcome !== 'pending') {
      await this.charge(id, invoice.id, today, run);
      return;
    }
    const provider = await this.gatewayOf(latest.provider);
    let event: PaymentEvent;
    try {
      event = await provider.lookup(latest.id, latest.reference ?? {});
    } catch (e) {
      this.logger.warn(`Charge ${latest.id} could not be asked about: ${String(e)}`);
      await this.defer(id, today);
      return;
    }
    if (event.outcome === 'pending' || event.outcome === 'ignored') await this.defer(id, today);
    else await this.settle(invoice, latest, event, today, run);
  }

  /**
   * Charges an open invoice to the kept card. With no card (or a gateway that keeps none) the
   * attempt counts as failed, and the payer is asked to pay it by link (`onInvoiceDue`). A charge
   * still pending is asked about on the next day.
   */
  private async charge(subscriptionId: string, invoiceId: string, today: string, run?: DueRun) {
    const found = await this.options.store.find(subscriptionId);
    const invoice = await this.options.store.findInvoice(invoiceId);
    if (!found || !invoice || invoice.status !== 'open') return;
    const { subscription } = found;
    const card = subscription.card;
    const provider = await this.options.provider();
    if (!card || !chargesSavedCards(provider) || card.provider !== provider.provider) {
      await this.failed(subscriptionId, invoice, today, run);
      return;
    }
    const attempt = invoice.attempts + 1;
    let event: PaymentEvent;
    try {
      event = await provider.chargeSavedCard({
        card,
        amount: invoice.total,
        // The same for a retry after no answer, so a gateway that dedupes takes the charge once.
        chargeReference: `${invoice.id}-${attempt}`,
        description: `Subscription ${invoice.reason}`,
        returnUrl: this.options.returnUrl(invoice),
        customer: await this.payer(subscription.subscriberId),
      });
    } catch (e) {
      await this.chargeError(subscription, invoice, attempt, e, today, run);
      return;
    }
    if (!event.paymentId) {
      await this.setAside(
        invoice,
        `Charge ${invoice.id}-${attempt} came back from ${provider.provider} without a payment id`,
      );
      return;
    }
    const payment: StoredPayment = {
      id: event.paymentId,
      invoiceId: invoice.id,
      provider: provider.provider,
      kind: 'charge',
      outcome: 'pending',
      reference: event.reference ?? null,
      createdAt: this.now(),
    };
    await this.options.store.addPayment(payment);
    const charged = { ...invoice, paymentId: payment.id, paymentReference: payment.reference };
    await this.options.store.saveInvoice(charged, 'open');
    if (event.outcome === 'succeeded' || event.outcome === 'failed') {
      await this.settle(charged, payment, event, today, run);
    } else {
      await this.defer(subscriptionId, today);
    }
  }

  private async chargeError(
    subscription: StoredSubscription,
    invoice: StoredInvoice,
    attempt: number,
    e: unknown,
    today: string,
    run?: DueRun,
  ) {
    if (e instanceof PaymentError && e.code === 'CHARGE_OUTCOME_UNKNOWN') {
      await this.setAside(
        invoice,
        `Charge ${invoice.id}-${attempt} got no answer from ${e.provider}: check its dashboard, then resolve the invoice`,
      );
      return;
    }
    if (e instanceof PaymentError && e.retriable) {
      // The gateway did not take it: the same charge again tomorrow, not counted against the payer.
      this.logger.warn(`Charge ${invoice.id}-${attempt} waits for tomorrow: ${e.message}`);
      await this.defer(subscription.id, today);
      return;
    }
    this.logger.error(
      `Charge ${invoice.id}-${attempt} for subscription ${subscription.id} was refused`,
      e instanceof Error ? e.stack : String(e),
    );
    await this.failed(subscription.id, invoice, today, run);
  }

  private async setAside(invoice: StoredInvoice, note: string) {
    await this.options.store.saveInvoice({ ...invoice, attention: note }, 'open');
    this.logger.error(note);
  }

  private async defer(subscriptionId: string, today: string) {
    await this.update(subscriptionId, (s) =>
      s.status === 'canceled' ? s : paymentDeferred(s, today),
    );
  }

  /** A failed attempt: the invoice counts it, the subscription goes past due (or ends). */
  private async failed(
    subscriptionId: string,
    invoice: StoredInvoice,
    today: string,
    run?: DueRun,
  ) {
    const counted = { ...invoice, attempts: invoice.attempts + 1, attention: null };
    if (!(await this.options.store.saveInvoice(counted, 'open'))) return;
    let before: SubscriptionStatus | undefined;
    const subscription = await this.update(subscriptionId, (s) => {
      before = s.status;
      return s.status === 'canceled'
        ? s
        : paymentFailed(s, today, this.options.retryDays ?? DEFAULT_RETRY_DAYS);
    });
    if (run) run.failed++;
    if (subscription.status === 'canceled') {
      await this.options.store.saveInvoice({ ...counted, status: 'void' }, 'open');
      if (run && before !== 'canceled') run.ended++;
      return;
    }
    await this.hook(this.options.onInvoiceDue, { invoice: counted, subscription });
  }

  /**
   * What the gateway says of a payment made for an invoice, acted on once per payment: a success
   * pays the invoice (one that came for an invoice paid or void is logged, to refund), a kept
   * card's failed charge counts as a failed attempt. A payer's failed try on the page is theirs.
   */
  private async settle(
    invoice: StoredInvoice,
    payment: StoredPayment,
    event: PaymentEvent,
    today: string,
    run?: DueRun,
  ): Promise<StoredInvoice> {
    if (event.outcome !== 'succeeded' && event.outcome !== 'failed') return invoice;
    if (!(await this.options.store.settlePayment(payment.id, event.outcome))) {
      return (await this.options.store.findInvoice(invoice.id)) ?? invoice;
    }
    if (event.outcome === 'failed') {
      if (payment.kind === 'charge' && invoice.status === 'open') {
        await this.failed(invoice.subscriptionId, invoice, today, run);
      }
      return (await this.options.store.findInvoice(invoice.id)) ?? invoice;
    }
    if (!amountMatches(event, { amount: invoice.total })) {
      this.logger.error(
        `Payment ${payment.id} for invoice ${invoice.id} took another amount: not counted as paid, refund it`,
      );
      return invoice;
    }
    const paid =
      invoice.status === 'open'
        ? await this.markPaid(
            {
              ...invoice,
              paymentId: payment.id,
              paymentReference: { ...(payment.reference ?? {}), ...(event.reference ?? {}) },
              attention: null,
            },
            event.savedCard ?? null,
          )
        : invoice;
    if (paid.paymentId !== payment.id) {
      this.logger.error(
        `Payment ${payment.id} came for invoice ${paid.id}, which is ${paid.status} already: refund it`,
      );
    } else if (run) {
      run.paid++;
    }
    return paid;
  }

  /** Marks it paid unless something else settled it first (then gives back what is stored). */
  private async markPaid(invoice: StoredInvoice, card: SavedCard | null): Promise<StoredInvoice> {
    const paid: StoredInvoice = { ...invoice, status: 'paid', paidAt: this.now() };
    if (!(await this.options.store.saveInvoice(paid, 'open'))) {
      return (await this.options.store.findInvoice(invoice.id)) ?? paid;
    }
    // Another invoice still open (two changes at once) stays due: this payment was not for it.
    const owing = await this.options.store.openInvoice(invoice.subscriptionId);
    let subscription: StoredSubscription;
    try {
      subscription = await this.update(invoice.subscriptionId, (s) => ({
        ...(owing && s.status !== 'canceled' ? s : paymentSucceeded(s)),
        ...(card ? { card } : {}),
      }));
    } catch (e) {
      if (e instanceof SubscriptionError && e.code === 'SUBSCRIPTION_ENDED') {
        this.logger.error(`Invoice ${invoice.id} was paid after its subscription ended: refund it`);
        return paid;
      }
      throw e;
    }
    await this.hook(this.options.onInvoicePaid, { invoice: paid, subscription });
    return paid;
  }

  /** What is left to pay of a subscription that ended is void; one set aside waits for a person. */
  private async voidOpen(subscriptionId: string) {
    for (;;) {
      const open = await this.options.store.openInvoice(subscriptionId);
      if (!open || open.attention) return;
      await this.options.store.saveInvoice({ ...open, status: 'void' }, 'open');
    }
  }

  private async keepInvoice(
    subscription: StoredSubscription,
    made: SubscriptionInvoice,
    reason: SubscriptionInvoiceReason,
  ): Promise<StoredInvoice> {
    const free = made.total === 0;
    const invoice: StoredInvoice = {
      id: randomUUID(),
      subscriptionId: subscription.id,
      subscriberId: subscription.subscriberId,
      reason,
      lines: made.lines,
      total: made.total,
      vat: made.vat,
      status: free ? 'paid' : 'open',
      paymentId: null,
      paymentReference: null,
      attempts: 0,
      attention: null,
      createdAt: this.now(),
      paidAt: free ? this.now() : null,
    };
    await this.options.store.createInvoice(invoice);
    if (free) await this.hook(this.options.onInvoicePaid, { invoice, subscription });
    return invoice;
  }

  private async openInvoiceOf(subscriberId: string, invoiceId: string): Promise<StoredInvoice> {
    const invoice = await this.options.store.findInvoice(invoiceId);
    if (!invoice || invoice.subscriberId !== subscriberId) throw notFound('Invoice');
    if (invoice.status !== 'open') {
      throw AppError.conflict(
        SUBSCRIPTIONS_ERROR_CODES.INVOICE_NOT_OPEN,
        'The invoice is not open',
      );
    }
    return invoice;
  }

  private async payer(subscriberId: string) {
    return this.options.payerOf ? await this.options.payerOf(subscriberId) : undefined;
  }

  private async updateBySubscriber(
    subscriberId: string,
    change: (s: StoredSubscription) => StoredSubscription,
  ): Promise<StoredSubscription> {
    const found = await this.options.store.findBySubscriber(subscriberId);
    if (!found) throw notFound('Subscription');
    return answer(() => this.update(found.subscription.id, change));
  }

  /** Reads, changes and saves the subscription, again if someone saved it meanwhile. */
  private async update(
    id: string,
    change: (s: StoredSubscription) => StoredSubscription,
  ): Promise<StoredSubscription> {
    for (let attempt = 0; attempt < RETRIES; attempt++) {
      const found = await this.options.store.find(id);
      if (!found) throw notFound('Subscription');
      const next = change(found.subscription);
      if (await this.options.store.save(next, found.version)) {
        await this.statusChanged(next, found.subscription.status);
        return next;
      }
    }
    throw AppError.conflict(BASE_ERROR_CODES.CONFLICT, 'The subscription changed; try again');
  }

  private async statusChanged(subscription: StoredSubscription, previous: SubscriptionStatus) {
    if (subscription.status === previous) return;
    await this.hook(this.options.onStatusChange, { subscription, previous });
  }

  private async hook<E>(fn: ((e: E) => unknown) | undefined, e: E) {
    if (!fn) return;
    try {
      await fn(e);
    } catch (error) {
      this.logger.error(
        'A subscription hook failed',
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
