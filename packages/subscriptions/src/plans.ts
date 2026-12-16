import type { Halalas, Localized } from '@rawasi/shared';
import { SubscriptionError } from './errors';

export const INTERVALS = ['month', 'year'] as const;
/** How often a subscription renews. */
export type Interval = (typeof INTERVALS)[number];

export interface PlanPrice {
  interval: Interval;
  /** What one unit (a seat, a branch) costs for one period, VAT included. */
  amount: Halalas;
}

/**
 * A plan, defined by the project. Keep a plan in the list after it stops being offered: the
 * subscriptions on it still renew. Hide it from the pricing page with a flag of your own.
 */
export interface Plan {
  /** Stable, kept on each subscription: `basic`, `pro`. */
  key: string;
  name: Localized;
  prices: readonly PlanPrice[];
  /** Days a new subscription tries the plan before its first charge. */
  trialDays?: number;
  /** What the plan opens: `reports`, `api`. */
  features?: readonly string[];
  /** The numbers it allows: `{ users: 10 }`. A key not here has no limit. */
  limits?: Readonly<Record<string, number>>;
}

/** The plan with this key; throws `PLAN_NOT_FOUND`. */
export function findPlan(plans: readonly Plan[], key: string): Plan {
  const plan = plans.find((p) => p.key === key);
  if (!plan) throw new SubscriptionError('PLAN_NOT_FOUND', `No plan "${key}"`);
  return plan;
}

/** A unit's price for one period of `interval`; throws `PLAN_PRICE_NOT_FOUND`. */
export function priceOf(plan: Plan, interval: Interval): Halalas {
  const price = plan.prices.find((p) => p.interval === interval);
  if (!price) {
    throw new SubscriptionError(
      'PLAN_PRICE_NOT_FOUND',
      `Plan "${plan.key}" has no ${interval} price`,
    );
  }
  return price.amount;
}

/** Whether the plan opens `feature`. */
export function hasFeature(plan: Plan, feature: string): boolean {
  return plan.features?.includes(feature) ?? false;
}

/** The plan's limit for `key`; null when it sets none. */
export function limitOf(plan: Plan, key: string): number | null {
  return plan.limits?.[key] ?? null;
}
