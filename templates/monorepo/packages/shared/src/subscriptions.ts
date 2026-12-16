import type { MySubscription, Plan } from '@starter/api-types';
import { LOCALE } from './locale';
import type { Tone } from './status';

type Subscription = NonNullable<MySubscription['subscription']>;

/** A subscription's chip: in use (brand), waiting for its first payment (amber), late (danger), ended (stone). */
export function subscriptionTone(status: string): Tone {
  if (status === 'active' || status === 'trialing') return 'brand';
  if (status === 'incomplete') return 'amber';
  if (status === 'past_due') return 'danger';
  return 'stone';
}

/** An invoice's chip: waiting (amber), paid (brand), void (stone). */
export function invoiceTone(status: string): Tone {
  if (status === 'open') return 'amber';
  if (status === 'paid') return 'brand';
  return 'stone';
}

/** A plan's name in the app's language. */
export const planName = (plan: Pick<Plan, 'name'>) => plan.name[LOCALE] ?? plan.name.ar;

/** A plan's price for an interval (`month`, `year`), in halalas; undefined when not sold so. */
export const priceFor = (plan: Pick<Plan, 'prices'>, interval: string) =>
  plan.prices.find((p) => p.interval === interval)?.amount;

/** The date that matters next for a subscription, and what happens on it; null when none. */
export function nextDate(
  s: Subscription,
): { kind: 'trialEnds' | 'renews' | 'ends' | 'retry'; date: string } | null {
  if (s.status === 'canceled' || s.status === 'incomplete') return null;
  if (s.status === 'past_due') return s.retryOn ? { kind: 'retry', date: s.retryOn } : null;
  if (s.cancelAtPeriodEnd) return { kind: 'ends', date: s.periodEnd };
  if (s.status === 'trialing' && s.trialEnd) return { kind: 'trialEnds', date: s.trialEnd };
  return { kind: 'renews', date: s.periodEnd };
}
