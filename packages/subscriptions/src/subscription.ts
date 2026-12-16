import { addCivilDays, civilDaysBetween, vatOf, type Halalas } from '@rawasi/shared';
import { SubscriptionError } from './errors';
import { civilDate, nextBoundary, periodBoundary } from './periods';
import { findPlan, priceOf, type Interval, type Plan } from './plans';

/**
 * - `incomplete`: started without a trial, its first invoice not paid yet (no access).
 * - `trialing`: trying the plan until `trialEnd`, nothing charged yet.
 * - `active`: in a period it pays for. A renewal's charge the gateway did not take is tried again
 *   on `retryOn` (`paymentDeferred`).
 * - `past_due`: a renewal's charge failed; tried again on `retryOn` (access goes on meanwhile).
 * - `canceled`: ended on `endedOn`.
 */
export type SubscriptionStatus = 'incomplete' | 'trialing' | 'active' | 'past_due' | 'canceled';

/** What is subscribed to: a plan, how often it renews, and how many units. */
export interface PlanChoice {
  plan: string;
  interval: Interval;
  /** Units the price is multiplied by (seats, branches): 1 or more. */
  quantity: number;
}

/** Money off the period invoices, from a coupon (check it with @rawasi/accounting's `evaluateCoupon`). */
export interface Discount {
  type: 'percent' | 'fixed';
  /** Basis points for `percent` (1000 = 10%), halalas for `fixed`. */
  value: number;
  /** How many more period invoices it takes off; null: all of them. */
  periodsLeft: number | null;
}

/**
 * A subscription's state. Keep it in your own row, with your own columns (id, customer): every
 * function here gives back the same object, changed, its other fields kept.
 */
export interface Subscription extends PlanChoice {
  status: SubscriptionStatus;
  /** Paid periods start on this date's day of the month (the month's last day when shorter). */
  anchor: string;
  /** The period now: from `periodStart` until `periodEnd`, the renewal date (not included). */
  periodStart: string;
  periodEnd: string;
  /** While trialing: the day the trial ends and the first charge is due. */
  trialEnd: string | null;
  /** Ends at `periodEnd` instead of renewing. */
  cancelAtPeriodEnd: boolean;
  endedOn: string | null;
  /** Failed charges of the invoice now due, and the day to try again. */
  failedAttempts: number;
  retryOn: string | null;
  /** A cheaper choice, or another interval, waiting for `periodEnd`. */
  pendingChange: PlanChoice | null;
  discount: Discount | null;
}

/**
 * - `plan`: a whole period.
 * - `unused`: the days left of the old choice, given back on an upgrade (negative).
 * - `remaining`: the same days on the new choice.
 * - `discount`: a discount's share of the period (negative).
 */
export type InvoiceLineKind = 'plan' | 'unused' | 'remaining' | 'discount';

export interface InvoiceLine extends PlanChoice {
  kind: InvoiceLineKind;
  periodStart: string;
  periodEnd: string;
  /** VAT included. */
  amount: Halalas;
}

/** What to charge now. Issue your tax invoice from its lines. */
export interface SubscriptionInvoice {
  lines: InvoiceLine[];
  /** VAT included. Never below zero; zero (all of it discounted) counts as paid at once. */
  total: Halalas;
  /** The VAT inside `total`. */
  vat: Halalas;
}

export interface SubscriptionChange<S extends Subscription = Subscription> {
  subscription: S;
  /** Charge it, then call `paymentSucceeded` or `paymentFailed`. Null: nothing to charge. */
  invoice: SubscriptionInvoice | null;
}

/** Days after each failed renewal charge to try again: three more tries, then it is canceled. */
export const DEFAULT_RETRY_DAYS: readonly number[] = [1, 3, 7];

const choiceOf = ({ plan, interval, quantity }: PlanChoice): PlanChoice => ({
  plan,
  interval,
  quantity,
});

const sameChoice = (a: PlanChoice, b: PlanChoice): boolean =>
  a.plan === b.plan && a.interval === b.interval && a.quantity === b.quantity;

function checkChoice(plans: readonly Plan[], choice: PlanChoice): Plan {
  const plan = findPlan(plans, choice.plan);
  priceOf(plan, choice.interval);
  if (!Number.isSafeInteger(choice.quantity) || choice.quantity < 1) {
    throw new SubscriptionError(
      'SUBSCRIPTION_QUANTITY_INVALID',
      `The quantity must be a whole number, 1 or more: ${choice.quantity}`,
    );
  }
  return plan;
}

function checkDiscount(discount: Discount | null | undefined): Discount | null {
  if (!discount) return null;
  const { type, value, periodsLeft } = discount;
  const valueHolds =
    type === 'percent'
      ? Number.isInteger(value) && value > 0 && value <= 10_000
      : Number.isSafeInteger(value) && value > 0;
  const periodsHold = periodsLeft === null || (Number.isInteger(periodsLeft) && periodsLeft > 0);
  if (!valueHolds || !periodsHold) {
    throw new RangeError(
      'A discount takes 1–10000 basis points or a positive number of halalas, for null or 1 or more periods',
    );
  }
  return discount;
}

const amountOf = (plans: readonly Plan[], choice: PlanChoice): Halalas =>
  priceOf(findPlan(plans, choice.plan), choice.interval) * choice.quantity;

function invoiceOf(lines: InvoiceLine[]): SubscriptionInvoice {
  const total = Math.max(
    0,
    lines.reduce((sum, line) => sum + line.amount, 0),
  );
  return { lines, total, vat: vatOf(total) };
}

/** A whole period's lines, the discount taken off it, and what is left of the discount. */
function periodInvoice(
  plans: readonly Plan[],
  choice: PlanChoice,
  periodStart: string,
  periodEnd: string,
  discount: Discount | null,
): { invoice: SubscriptionInvoice; discount: Discount | null } {
  const amount = amountOf(plans, choice);
  const lines: InvoiceLine[] = [
    { kind: 'plan', ...choiceOf(choice), periodStart, periodEnd, amount },
  ];
  if (!discount) return { invoice: invoiceOf(lines), discount: null };
  const off = Math.min(
    amount,
    discount.type === 'percent' ? Math.round((amount * discount.value) / 10_000) : discount.value,
  );
  if (off > 0) {
    lines.push({ kind: 'discount', ...choiceOf(choice), periodStart, periodEnd, amount: -off });
  }
  const left =
    discount.periodsLeft === null
      ? discount
      : discount.periodsLeft > 1
        ? { ...discount, periodsLeft: discount.periodsLeft - 1 }
        : null;
  return { invoice: invoiceOf(lines), discount: left };
}

/** An invoice of nothing is paid as soon as it is made. */
function settle<S extends Subscription>(
  subscription: S,
  invoice: SubscriptionInvoice,
): SubscriptionChange<S> {
  return invoice.total === 0
    ? { subscription: paymentSucceeded(subscription), invoice }
    : { subscription, invoice };
}

/**
 * Starts a subscription on `today`. With the plan's trial days (unless `trial: false`) it is
 * `trialing` and nothing is charged until `trialEnd`, the day its paid periods count from.
 * Without, it is `incomplete` with the first period's invoice: charge it, then
 * `paymentSucceeded` makes it `active`.
 */
export function subscribe(
  plans: readonly Plan[],
  choice: PlanChoice,
  options: { today: string; trial?: boolean; discount?: Discount | null },
): SubscriptionChange {
  const today = civilDate(options.today, 'today');
  const plan = checkChoice(plans, choice);
  const discount = checkDiscount(options.discount);
  const trialDays = options.trial === false ? 0 : (plan.trialDays ?? 0);
  if (!Number.isInteger(trialDays) || trialDays < 0) {
    throw new RangeError(`Plan "${plan.key}" has trialDays that are not a whole number of days`);
  }
  const base = {
    ...choiceOf(choice),
    cancelAtPeriodEnd: false,
    endedOn: null,
    failedAttempts: 0,
    retryOn: null,
    pendingChange: null,
  };
  if (trialDays > 0) {
    const trialEnd = addCivilDays(today, trialDays);
    const subscription: Subscription = {
      ...base,
      status: 'trialing',
      anchor: trialEnd,
      periodStart: today,
      periodEnd: trialEnd,
      trialEnd,
      discount,
    };
    return { subscription, invoice: null };
  }
  const periodEnd = periodBoundary(today, choice.interval, 1);
  const first = periodInvoice(plans, choice, today, periodEnd, discount);
  const subscription: Subscription = {
    ...base,
    status: 'incomplete',
    anchor: today,
    periodStart: today,
    periodEnd,
    trialEnd: null,
    discount: first.discount,
  };
  return settle(subscription, first.invoice);
}

/**
 * What a subscription needs on `today`: `renew` once its period (or trial) has ended, `retry`
 * when a failed or deferred charge is due again, else null. Run it daily over the subscriptions:
 * the ones due are active or trialing with `periodEnd` on or before `today`, and active or past due
 * with `retryOn` on or before it.
 */
export function dueAction(subscription: Subscription, today: string): 'renew' | 'retry' | null {
  civilDate(today, 'today');
  const { status, periodEnd, retryOn } = subscription;
  if ((status === 'active' || status === 'trialing') && today >= periodEnd) return 'renew';
  const retries = status === 'past_due' || status === 'active';
  if (retries && retryOn !== null && today >= retryOn) return 'retry';
  return null;
}

/**
 * Moves an active or trialing subscription whose period has ended into the next one, with the
 * waiting change, and gives that period's invoice. One that was cancelled at the period's end
 * ends instead. Anything else, or a period not ended yet, comes back unchanged. A subscription
 * more than one period behind needs one call per period.
 */
export function renew<S extends Subscription>(
  plans: readonly Plan[],
  subscription: S,
  today: string,
): SubscriptionChange<S> {
  if (dueAction(subscription, today) !== 'renew') return { subscription, invoice: null };
  if (subscription.cancelAtPeriodEnd) {
    return {
      subscription: {
        ...subscription,
        status: 'canceled',
        endedOn: subscription.periodEnd,
        trialEnd: null,
        pendingChange: null,
      },
      invoice: null,
    };
  }
  const choice = subscription.pendingChange ?? choiceOf(subscription);
  checkChoice(plans, choice);
  // Another interval counts its periods from the day it starts.
  const anchor =
    choice.interval === subscription.interval ? subscription.anchor : subscription.periodEnd;
  const periodStart = subscription.periodEnd;
  const periodEnd = nextBoundary(anchor, choice.interval, periodStart);
  const next = periodInvoice(plans, choice, periodStart, periodEnd, subscription.discount);
  return settle(
    {
      ...subscription,
      ...choiceOf(choice),
      status: 'active',
      anchor,
      periodStart,
      periodEnd,
      trialEnd: null,
      pendingChange: null,
      failedAttempts: 0,
      retryOn: null,
      discount: next.discount,
    },
    next.invoice,
  );
}

/** The invoice due was paid: the subscription is active (a trialing one stays trialing). */
export function paymentSucceeded<S extends Subscription>(subscription: S): S {
  if (subscription.status === 'canceled') {
    throw new SubscriptionError(
      'SUBSCRIPTION_ENDED',
      'The subscription has ended: refund the payment',
    );
  }
  return {
    ...subscription,
    status: subscription.status === 'trialing' ? 'trialing' : 'active',
    failedAttempts: 0,
    retryOn: null,
  };
}

/**
 * The charge of the invoice due failed on `today`. A renewal becomes `past_due`, to try again
 * `retryDays[n]` days later after the n-th failure; once they run out it is canceled. A first
 * invoice (`incomplete`) waits for the payer to try again.
 */
export function paymentFailed<S extends Subscription>(
  subscription: S,
  today: string,
  retryDays: readonly number[] = DEFAULT_RETRY_DAYS,
): S {
  civilDate(today, 'today');
  if (subscription.status === 'canceled') {
    throw new SubscriptionError('SUBSCRIPTION_ENDED', 'The subscription has ended');
  }
  if (!retryDays.every((days) => Number.isInteger(days) && days > 0)) {
    throw new RangeError('retryDays must be whole numbers of days, 1 or more');
  }
  const failedAttempts = subscription.failedAttempts + 1;
  if (subscription.status === 'incomplete')
    return { ...subscription, failedAttempts, retryOn: null };
  const wait = retryDays[failedAttempts - 1];
  if (wait === undefined) {
    return {
      ...subscription,
      status: 'canceled',
      endedOn: today,
      failedAttempts,
      retryOn: null,
      cancelAtPeriodEnd: false,
      pendingChange: null,
    };
  }
  return {
    ...subscription,
    status: 'past_due',
    failedAttempts,
    retryOn: addCivilDays(today, wait),
  };
}

/**
 * The invoice due could not be charged on `today` for a reason of the gateway's, not the payer's
 * (it did not take the charge): tried again `days` days later (1 by default). No attempt is
 * counted and the status stays. A first invoice (`incomplete`) is the payer's to pay, so that
 * one, like a trial, comes back unchanged.
 */
export function paymentDeferred<S extends Subscription>(
  subscription: S,
  today: string,
  days = 1,
): S {
  civilDate(today, 'today');
  if (subscription.status === 'canceled') {
    throw new SubscriptionError('SUBSCRIPTION_ENDED', 'The subscription has ended');
  }
  if (!Number.isInteger(days) || days < 1) {
    throw new RangeError('days must be a whole number of days, 1 or more');
  }
  if (subscription.status !== 'active' && subscription.status !== 'past_due') return subscription;
  return { ...subscription, retryOn: addCivilDays(today, days) };
}

/**
 * Changes plan, interval or quantity on `today`. Choosing what is subscribed to already drops a
 * waiting change. While trialing the change is made at once, with nothing to pay. On an active
 * subscription, a dearer choice in the same interval starts at once: the days left are given
 * back on the old choice (`unused`) and charged on the new (`remaining`), on one invoice, with
 * no discount. A cheaper or equal choice, or another interval, waits for the period's end.
 */
export function changePlan<S extends Subscription>(
  plans: readonly Plan[],
  subscription: S,
  choice: PlanChoice,
  today: string,
): SubscriptionChange<S> {
  civilDate(today, 'today');
  checkChoice(plans, choice);
  const current = choiceOf(subscription);
  if (sameChoice(choice, current))
    return { subscription: { ...subscription, pendingChange: null }, invoice: null };
  if (subscription.status === 'trialing') {
    return {
      subscription: { ...subscription, ...choiceOf(choice), pendingChange: null },
      invoice: null,
    };
  }
  if (subscription.status !== 'active') {
    throw new SubscriptionError(
      'SUBSCRIPTION_NOT_CHANGEABLE',
      `A ${subscription.status} subscription cannot change its plan`,
    );
  }
  const oldAmount = amountOf(plans, current);
  const newAmount = amountOf(plans, choice);
  if (choice.interval !== subscription.interval || newAmount <= oldAmount) {
    return { subscription: { ...subscription, pendingChange: choiceOf(choice) }, invoice: null };
  }
  const changed = { ...subscription, ...choiceOf(choice), pendingChange: null };
  const periodDays = civilDaysBetween(subscription.periodStart, subscription.periodEnd);
  const daysLeft = Math.min(periodDays, civilDaysBetween(today, subscription.periodEnd));
  if (daysLeft <= 0) return { subscription: changed, invoice: null };
  const from = addCivilDays(subscription.periodEnd, -daysLeft);
  const share = (amount: Halalas): Halalas => Math.round((amount * daysLeft) / periodDays);
  const lines: InvoiceLine[] = [
    {
      kind: 'unused',
      ...current,
      periodStart: from,
      periodEnd: subscription.periodEnd,
      amount: -share(oldAmount),
    },
    {
      kind: 'remaining',
      ...choiceOf(choice),
      periodStart: from,
      periodEnd: subscription.periodEnd,
      amount: share(newAmount),
    },
  ];
  return settle(changed, invoiceOf(lines));
}

/**
 * Cancels on `today`: at the period's end by default (access goes on until then), or at once
 * with `immediately`, without a refund. One not paid for (`incomplete`, `past_due`) ends at once.
 */
export function cancel<S extends Subscription>(
  subscription: S,
  today: string,
  options: { immediately?: boolean } = {},
): S {
  civilDate(today, 'today');
  if (subscription.status === 'canceled') return subscription;
  const now =
    options.immediately === true ||
    subscription.status === 'incomplete' ||
    subscription.status === 'past_due';
  if (!now) return { ...subscription, cancelAtPeriodEnd: true };
  return {
    ...subscription,
    status: 'canceled',
    endedOn: today,
    cancelAtPeriodEnd: false,
    pendingChange: null,
    retryOn: null,
  };
}

/** Takes back a cancellation at the period's end. A canceled subscription cannot come back. */
export function resume<S extends Subscription>(subscription: S): S {
  if (subscription.status === 'canceled') {
    throw new SubscriptionError(
      'SUBSCRIPTION_ENDED',
      'A canceled subscription cannot resume: start a new one',
    );
  }
  return { ...subscription, cancelAtPeriodEnd: false };
}

/** Sets the discount the next period invoices take off, or removes it with null. */
export function withDiscount<S extends Subscription>(
  subscription: S,
  discount: Discount | null,
): S {
  return { ...subscription, discount: checkDiscount(discount) };
}

/**
 * Whether the subscriber may use the plan on `today`: while trialing, active or past due (the
 * days its charge is tried again), until the end of a period it was cancelled at.
 */
export function hasAccess(subscription: Subscription, today: string): boolean {
  civilDate(today, 'today');
  if (subscription.status === 'incomplete' || subscription.status === 'canceled') return false;
  return !(subscription.cancelAtPeriodEnd && today >= subscription.periodEnd);
}
