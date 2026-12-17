import type { Plan } from '@rawasi/subscriptions';

/**
 * What the app sells: prices per unit in halalas, VAT included, monthly and yearly. Keep a plan
 * here after you stop selling it: the subscriptions on it still renew.
 */
export const PLANS: Plan[] = [
  {
    key: 'basic',
    name: { ar: 'الأساسية', en: 'Basic' },
    prices: [
      { interval: 'month', amount: 4_900 },
      { interval: 'year', amount: 49_000 },
    ],
    limits: { members: 5 },
  },
  {
    key: 'pro',
    name: { ar: 'الاحترافية', en: 'Pro' },
    prices: [
      { interval: 'month', amount: 14_900 },
      { interval: 'year', amount: 149_000 },
    ],
    trialDays: 14,
    features: ['exports'],
    limits: { members: 50 },
  },
];

/**
 * What a plan opens: guard a route with `@RequiresFeature(FEATURES.exports)`. Its `limits` are
 * read through `PLAN_LIMITS` (`members`: how many people an organization may have, invitations
 * waiting included).
 */
export const FEATURES = { exports: 'exports' } as const;
