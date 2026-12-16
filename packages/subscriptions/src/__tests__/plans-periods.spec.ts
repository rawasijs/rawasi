import { describe, expect, it } from 'vitest';
import { SubscriptionError } from '../errors';
import { civilDate, nextBoundary, periodBoundary } from '../periods';
import { findPlan, hasFeature, limitOf, priceOf, type Plan } from '../plans';

const BASIC: Plan = {
  key: 'basic',
  name: { ar: 'الأساسية', en: 'Basic' },
  prices: [{ interval: 'month', amount: 9_900 }],
  features: ['reports'],
  limits: { users: 3 },
};
const PLANS = [BASIC];

const codeOf = (fn: () => unknown): string | undefined => {
  try {
    fn();
  } catch (error) {
    return error instanceof SubscriptionError ? error.code : 'not a SubscriptionError';
  }
  return undefined;
};

describe('plans', () => {
  it('finds a plan by its key, and refuses one that is not there', () => {
    expect(findPlan(PLANS, 'basic')).toBe(BASIC);
    expect(codeOf(() => findPlan(PLANS, 'gold'))).toBe('PLAN_NOT_FOUND');
  });

  it('gives the price of an interval, and refuses one the plan does not sell', () => {
    expect(priceOf(BASIC, 'month')).toBe(9_900);
    expect(codeOf(() => priceOf(BASIC, 'year'))).toBe('PLAN_PRICE_NOT_FOUND');
  });

  it('answers what a plan opens and allows', () => {
    expect(hasFeature(BASIC, 'reports')).toBe(true);
    expect(hasFeature(BASIC, 'api')).toBe(false);
    expect(hasFeature({ ...BASIC, features: undefined }, 'reports')).toBe(false);
    expect(limitOf(BASIC, 'users')).toBe(3);
    expect(limitOf(BASIC, 'branches')).toBeNull();
  });
});

describe('periods', () => {
  it('keeps the anchor day, or the last day of a shorter month', () => {
    expect(periodBoundary('2026-01-31', 'month', 1)).toBe('2026-02-28');
    expect(periodBoundary('2026-01-31', 'month', 2)).toBe('2026-03-31');
    expect(periodBoundary('2028-01-31', 'month', 1)).toBe('2028-02-29');
    expect(periodBoundary('2028-02-29', 'year', 1)).toBe('2029-02-28');
    expect(periodBoundary('2028-02-29', 'year', 4)).toBe('2032-02-29');
  });

  it('finds when the period running on a date ends', () => {
    expect(nextBoundary('2026-01-31', 'month', '2026-01-31')).toBe('2026-02-28');
    expect(nextBoundary('2026-01-31', 'month', '2026-02-10')).toBe('2026-02-28');
    expect(nextBoundary('2026-01-31', 'month', '2026-02-28')).toBe('2026-03-31');
    expect(nextBoundary('2026-01-31', 'month', '2027-01-30')).toBe('2027-01-31');
    expect(nextBoundary('2026-01-15', 'year', '2026-06-01')).toBe('2027-01-15');
  });

  it('refuses what is not a civil date', () => {
    expect(civilDate('2026-12-17')).toBe('2026-12-17');
    expect(() => civilDate('2026-02-30', 'today')).toThrow('today must be a civil date');
    expect(() => periodBoundary('17/12/2026', 'month', 1)).toThrow(RangeError);
  });
});
