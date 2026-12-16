import type { MySubscription } from '@starter/api-types';
import { describe, expect, it } from 'vitest';
import { invoiceTone, nextDate, planName, priceFor, subscriptionTone } from './subscriptions';

type Subscription = NonNullable<MySubscription['subscription']>;
const active = {
  status: 'active',
  periodEnd: '2027-02-28',
  trialEnd: null,
  retryOn: null,
  cancelAtPeriodEnd: false,
} as Subscription;

describe('subscriptions', () => {
  it('tints a subscription by its status, and an invoice by its own', () => {
    expect(
      ['active', 'trialing', 'incomplete', 'past_due', 'canceled'].map(subscriptionTone),
    ).toEqual(['brand', 'brand', 'amber', 'danger', 'stone']);
    expect(['open', 'paid', 'void'].map(invoiceTone)).toEqual(['amber', 'brand', 'stone']);
  });

  it('reads a plan’s name and its price for an interval', () => {
    const plan = {
      name: { ar: 'الأساسية', en: 'Basic' },
      prices: [{ interval: 'month' as const, amount: 4_900 }],
    };
    expect(planName(plan)).toBe('الأساسية');
    expect(priceFor(plan, 'month')).toBe(4_900);
    expect(priceFor(plan, 'year')).toBeUndefined();
  });

  it('says which date comes next: a renewal, an end, a trial’s end, a retry', () => {
    expect(nextDate(active)).toEqual({ kind: 'renews', date: '2027-02-28' });
    expect(nextDate({ ...active, cancelAtPeriodEnd: true })).toEqual({
      kind: 'ends',
      date: '2027-02-28',
    });
    expect(nextDate({ ...active, status: 'trialing', trialEnd: '2027-01-15' })).toEqual({
      kind: 'trialEnds',
      date: '2027-01-15',
    });
    expect(nextDate({ ...active, status: 'past_due', retryOn: '2027-03-01' })).toEqual({
      kind: 'retry',
      date: '2027-03-01',
    });
    expect(nextDate({ ...active, status: 'past_due' })).toBeNull();
    expect(nextDate({ ...active, status: 'canceled' })).toBeNull();
    expect(nextDate({ ...active, status: 'incomplete' })).toBeNull();
  });
});
