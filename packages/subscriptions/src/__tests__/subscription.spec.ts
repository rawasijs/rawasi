import { describe, expect, it } from 'vitest';
import { SubscriptionError } from '../errors';
import type { Plan } from '../plans';
import {
  cancel,
  changePlan,
  dueAction,
  hasAccess,
  paymentDeferred,
  paymentFailed,
  paymentSucceeded,
  renew,
  resume,
  subscribe,
  withDiscount,
  type Subscription,
} from '../subscription';

const PLANS: Plan[] = [
  {
    key: 'basic',
    name: { ar: 'الأساسية', en: 'Basic' },
    prices: [
      { interval: 'month', amount: 9_900 },
      { interval: 'year', amount: 99_000 },
    ],
  },
  {
    key: 'pro',
    name: { ar: 'الاحترافية', en: 'Pro' },
    prices: [
      { interval: 'month', amount: 29_900 },
      { interval: 'year', amount: 299_000 },
    ],
    trialDays: 14,
  },
  { key: 'team', name: { ar: 'الفريق' }, prices: [{ interval: 'month', amount: 5_000 }] },
];

const codeOf = (fn: () => unknown): string | undefined => {
  try {
    fn();
  } catch (error) {
    return error instanceof SubscriptionError ? error.code : 'not a SubscriptionError';
  }
  return undefined;
};

/** A paid monthly Basic subscription for March 2026, anchored on the 1st. */
const march = (overrides: Partial<Subscription> = {}): Subscription => ({
  plan: 'basic',
  interval: 'month',
  quantity: 1,
  status: 'active',
  anchor: '2026-01-01',
  periodStart: '2026-03-01',
  periodEnd: '2026-04-01',
  trialEnd: null,
  cancelAtPeriodEnd: false,
  endedOn: null,
  failedAttempts: 0,
  retryOn: null,
  pendingChange: null,
  discount: null,
  ...overrides,
});

describe('subscribe', () => {
  it('starts without a trial as incomplete, with the first period to pay', () => {
    const { subscription, invoice } = subscribe(
      PLANS,
      { plan: 'basic', interval: 'month', quantity: 2 },
      { today: '2026-01-31' },
    );
    expect(subscription).toMatchObject({
      status: 'incomplete',
      anchor: '2026-01-31',
      periodStart: '2026-01-31',
      periodEnd: '2026-02-28',
      trialEnd: null,
    });
    expect(invoice).toEqual({
      lines: [
        {
          kind: 'plan',
          plan: 'basic',
          interval: 'month',
          quantity: 2,
          periodStart: '2026-01-31',
          periodEnd: '2026-02-28',
          amount: 19_800,
        },
      ],
      total: 19_800,
      vat: 2_583,
    });
    expect(hasAccess(subscription, '2026-01-31')).toBe(false);
    expect(paymentSucceeded(subscription).status).toBe('active');
  });

  it('starts a plan with trial days trialing, with nothing to pay', () => {
    const { subscription, invoice } = subscribe(
      PLANS,
      { plan: 'pro', interval: 'month', quantity: 1 },
      { today: '2026-01-01' },
    );
    expect(invoice).toBeNull();
    expect(subscription).toMatchObject({
      status: 'trialing',
      anchor: '2026-01-15',
      periodStart: '2026-01-01',
      periodEnd: '2026-01-15',
      trialEnd: '2026-01-15',
    });
    expect(hasAccess(subscription, '2026-01-10')).toBe(true);
  });

  it('skips the trial when asked', () => {
    const { subscription, invoice } = subscribe(
      PLANS,
      { plan: 'pro', interval: 'year', quantity: 1 },
      { today: '2026-01-01', trial: false },
    );
    expect(subscription.status).toBe('incomplete');
    expect(subscription.periodEnd).toBe('2027-01-01');
    expect(invoice?.total).toBe(299_000);
  });

  it('takes a discount off, counting the periods it has left', () => {
    const { subscription, invoice } = subscribe(
      PLANS,
      { plan: 'basic', interval: 'month', quantity: 1 },
      { today: '2026-01-01', discount: { type: 'percent', value: 1_000, periodsLeft: 2 } },
    );
    expect(invoice?.lines.map((l) => [l.kind, l.amount])).toEqual([
      ['plan', 9_900],
      ['discount', -990],
    ]);
    expect(invoice?.total).toBe(8_910);
    expect(invoice?.vat).toBe(1_162);
    expect(subscription.discount).toEqual({ type: 'percent', value: 1_000, periodsLeft: 1 });
  });

  it('counts an invoice that a discount covers as paid', () => {
    const { subscription, invoice } = subscribe(
      PLANS,
      { plan: 'basic', interval: 'month', quantity: 1 },
      { today: '2026-01-01', discount: { type: 'fixed', value: 50_000, periodsLeft: 1 } },
    );
    expect(invoice?.total).toBe(0);
    expect(invoice?.lines[1]?.amount).toBe(-9_900);
    expect(subscription.status).toBe('active');
    expect(subscription.discount).toBeNull();
  });

  it('refuses an unknown plan, an interval the plan does not sell, and a bad quantity', () => {
    const today = { today: '2026-01-01' };
    expect(
      codeOf(() => subscribe(PLANS, { plan: 'gold', interval: 'month', quantity: 1 }, today)),
    ).toBe('PLAN_NOT_FOUND');
    expect(
      codeOf(() => subscribe(PLANS, { plan: 'team', interval: 'year', quantity: 1 }, today)),
    ).toBe('PLAN_PRICE_NOT_FOUND');
    for (const quantity of [0, 1.5]) {
      expect(
        codeOf(() => subscribe(PLANS, { plan: 'team', interval: 'month', quantity }, today)),
      ).toBe('SUBSCRIPTION_QUANTITY_INVALID');
    }
  });

  it('refuses a bad discount, bad trial days and a bad date', () => {
    const choice = { plan: 'basic', interval: 'month', quantity: 1 } as const;
    for (const discount of [
      { type: 'percent', value: 10_001, periodsLeft: 1 },
      { type: 'fixed', value: 0, periodsLeft: 1 },
      { type: 'percent', value: 1_000, periodsLeft: 0 },
    ] as const) {
      expect(() => subscribe(PLANS, choice, { today: '2026-01-01', discount })).toThrow(RangeError);
    }
    const halfDay: Plan[] = [{ ...PLANS[0]!, trialDays: 0.5 }];
    expect(() => subscribe(halfDay, choice, { today: '2026-01-01' })).toThrow(RangeError);
    expect(() => subscribe(PLANS, choice, { today: '2026-13-01' })).toThrow(RangeError);
  });
});

describe('renewing', () => {
  it('is due on the period end, not before', () => {
    expect(dueAction(march(), '2026-03-31')).toBeNull();
    expect(dueAction(march(), '2026-04-01')).toBe('renew');
    expect(renew(PLANS, march(), '2026-03-31')).toEqual({ subscription: march(), invoice: null });
  });

  it('moves into the next period with its invoice, keeping the project fields', () => {
    const row = {
      ...march({ anchor: '2026-01-31', periodStart: '2026-02-28', periodEnd: '2026-03-31' }),
      id: 's1',
    };
    const { subscription, invoice } = renew(PLANS, row, '2026-03-31');
    expect(subscription).toMatchObject({
      id: 's1',
      status: 'active',
      periodStart: '2026-03-31',
      periodEnd: '2026-04-30',
    });
    expect(invoice?.lines).toEqual([
      {
        kind: 'plan',
        plan: 'basic',
        interval: 'month',
        quantity: 1,
        periodStart: '2026-03-31',
        periodEnd: '2026-04-30',
        amount: 9_900,
      },
    ]);
  });

  it('ends a trial into its first paid period', () => {
    const trial = subscribe(
      PLANS,
      { plan: 'pro', interval: 'month', quantity: 1 },
      { today: '2026-01-01' },
    );
    expect(dueAction(trial.subscription, '2026-01-15')).toBe('renew');
    const { subscription, invoice } = renew(PLANS, trial.subscription, '2026-01-15');
    expect(subscription).toMatchObject({
      status: 'active',
      trialEnd: null,
      periodStart: '2026-01-15',
      periodEnd: '2026-02-15',
    });
    expect(invoice?.total).toBe(29_900);
  });

  it('ends one cancelled at the period end, with nothing to pay', () => {
    const { subscription, invoice } = renew(
      PLANS,
      march({ cancelAtPeriodEnd: true }),
      '2026-04-01',
    );
    expect(invoice).toBeNull();
    expect(subscription).toMatchObject({ status: 'canceled', endedOn: '2026-04-01' });
  });

  it('applies a waiting change, and counts another interval from the day it starts', () => {
    const cheaper = renew(
      PLANS,
      march({ plan: 'pro', pendingChange: { plan: 'basic', interval: 'month', quantity: 1 } }),
      '2026-04-01',
    );
    expect(cheaper.subscription).toMatchObject({
      plan: 'basic',
      pendingChange: null,
      anchor: '2026-01-01',
    });
    expect(cheaper.invoice?.total).toBe(9_900);

    const yearly = renew(
      PLANS,
      march({ pendingChange: { plan: 'basic', interval: 'year', quantity: 1 } }),
      '2026-04-01',
    );
    expect(yearly.subscription).toMatchObject({
      interval: 'year',
      anchor: '2026-04-01',
      periodStart: '2026-04-01',
      periodEnd: '2027-04-01',
    });
    expect(yearly.invoice?.total).toBe(99_000);
  });

  it('uses up a discount and keeps one for every period', () => {
    const last = renew(
      PLANS,
      march({ discount: { type: 'fixed', value: 900, periodsLeft: 1 } }),
      '2026-04-01',
    );
    expect(last.invoice?.total).toBe(9_000);
    expect(last.subscription.discount).toBeNull();
    const forever = { type: 'percent', value: 5_000, periodsLeft: null } as const;
    const kept = renew(PLANS, march({ discount: forever }), '2026-04-01');
    expect(kept.invoice?.total).toBe(4_950);
    expect(kept.subscription.discount).toEqual(forever);
  });

  it('leaves a past due subscription to its retries', () => {
    const late = march({ status: 'past_due', failedAttempts: 1, retryOn: '2026-04-02' });
    expect(dueAction(late, '2026-04-01')).toBeNull();
    expect(dueAction(late, '2026-04-02')).toBe('retry');
    expect(renew(PLANS, late, '2026-04-05').invoice).toBeNull();
  });
});

describe('payments', () => {
  it('tries a failed renewal again after 1, 3 and 7 days, then cancels it', () => {
    let s = paymentFailed(march(), '2026-04-01');
    expect(s).toMatchObject({ status: 'past_due', failedAttempts: 1, retryOn: '2026-04-02' });
    s = paymentFailed(s, '2026-04-02');
    expect(s).toMatchObject({ failedAttempts: 2, retryOn: '2026-04-05' });
    s = paymentFailed(s, '2026-04-05');
    expect(s).toMatchObject({ failedAttempts: 3, retryOn: '2026-04-12' });
    expect(hasAccess(s, '2026-04-10')).toBe(true);
    s = paymentFailed(s, '2026-04-12');
    expect(s).toMatchObject({ status: 'canceled', endedOn: '2026-04-12', retryOn: null });
    expect(hasAccess(s, '2026-04-12')).toBe(false);
  });

  it('takes its own retry days', () => {
    const once = paymentFailed(march(), '2026-04-01', [2]);
    expect(once.retryOn).toBe('2026-04-03');
    expect(paymentFailed(once, '2026-04-03', [2]).status).toBe('canceled');
    expect(() => paymentFailed(march(), '2026-04-01', [0])).toThrow(RangeError);
  });

  it('tries a charge the gateway did not take again the next day, counting nothing', () => {
    const april = renew(PLANS, march(), '2026-04-01').subscription;
    const waiting = paymentDeferred(april, '2026-04-01');
    expect(waiting).toMatchObject({ status: 'active', failedAttempts: 0, retryOn: '2026-04-02' });
    expect(dueAction(waiting, '2026-04-01')).toBeNull();
    expect(dueAction(waiting, '2026-04-02')).toBe('retry');
    expect(dueAction(waiting, '2026-05-01')).toBe('renew');
    expect(hasAccess(waiting, '2026-04-02')).toBe(true);
    expect(paymentSucceeded(waiting).retryOn).toBeNull();
    const late = march({ status: 'past_due', failedAttempts: 2, retryOn: '2026-04-05' });
    expect(paymentDeferred(late, '2026-04-05', 2)).toMatchObject({
      status: 'past_due',
      failedAttempts: 2,
      retryOn: '2026-04-07',
    });
  });

  it('defers nothing for a first invoice or a trial, and nothing once ended', () => {
    const { subscription } = subscribe(
      PLANS,
      { plan: 'basic', interval: 'month', quantity: 1 },
      { today: '2026-01-01' },
    );
    expect(paymentDeferred(subscription, '2026-01-01')).toBe(subscription);
    const trial = march({ status: 'trialing' });
    expect(paymentDeferred(trial, '2026-03-05')).toBe(trial);
    expect(() => paymentDeferred(march(), '2026-04-01', 0)).toThrow(RangeError);
    const ended = march({ status: 'canceled', endedOn: '2026-03-10' });
    expect(codeOf(() => paymentDeferred(ended, '2026-03-11'))).toBe('SUBSCRIPTION_ENDED');
  });

  it('gets a past due subscription back to active once paid', () => {
    const late = march({ status: 'past_due', failedAttempts: 2, retryOn: '2026-04-05' });
    expect(paymentSucceeded(late)).toMatchObject({
      status: 'active',
      failedAttempts: 0,
      retryOn: null,
    });
  });

  it('leaves a first invoice that failed to the payer', () => {
    const { subscription } = subscribe(
      PLANS,
      { plan: 'basic', interval: 'month', quantity: 1 },
      { today: '2026-01-01' },
    );
    expect(paymentFailed(subscription, '2026-01-01')).toMatchObject({
      status: 'incomplete',
      failedAttempts: 1,
      retryOn: null,
    });
  });

  it('keeps a trial trialing, and refuses payments for one that ended', () => {
    expect(paymentSucceeded(march({ status: 'trialing' })).status).toBe('trialing');
    const ended = march({ status: 'canceled', endedOn: '2026-03-10' });
    expect(codeOf(() => paymentSucceeded(ended))).toBe('SUBSCRIPTION_ENDED');
    expect(codeOf(() => paymentFailed(ended, '2026-03-11'))).toBe('SUBSCRIPTION_ENDED');
  });
});

describe('changing plans', () => {
  it('charges an upgrade for the days left, giving back the old plan for them', () => {
    const { subscription, invoice } = changePlan(
      PLANS,
      march(),
      { plan: 'pro', interval: 'month', quantity: 1 },
      '2026-03-17',
    );
    expect(subscription).toMatchObject({
      plan: 'pro',
      periodEnd: '2026-04-01',
      pendingChange: null,
    });
    expect(
      invoice?.lines.map((l) => [l.kind, l.plan, l.periodStart, l.periodEnd, l.amount]),
    ).toEqual([
      ['unused', 'basic', '2026-03-17', '2026-04-01', -4_790],
      ['remaining', 'pro', '2026-03-17', '2026-04-01', 14_468],
    ]);
    expect(invoice?.total).toBe(9_678);
    expect(invoice?.vat).toBe(1_262);
  });

  it('charges more seats at once', () => {
    const { invoice } = changePlan(
      PLANS,
      march({ plan: 'team', quantity: 3 }),
      { plan: 'team', interval: 'month', quantity: 5 },
      '2026-03-17',
    );
    expect(invoice?.lines.map((l) => [l.kind, l.quantity, l.amount])).toEqual([
      ['unused', 3, -7_258],
      ['remaining', 5, 12_097],
    ]);
  });

  it('keeps a cheaper plan, fewer seats or another interval for the period end', () => {
    for (const choice of [
      { plan: 'basic', interval: 'month', quantity: 1 },
      { plan: 'pro', interval: 'year', quantity: 1 },
    ] as const) {
      const { subscription, invoice } = changePlan(
        PLANS,
        march({ plan: 'pro' }),
        choice,
        '2026-03-17',
      );
      expect(invoice).toBeNull();
      expect(subscription.plan).toBe('pro');
      expect(subscription.pendingChange).toEqual(choice);
    }
  });

  it('drops a waiting change when the current plan is chosen again', () => {
    const waiting = march({ pendingChange: { plan: 'team', interval: 'month', quantity: 1 } });
    const { subscription, invoice } = changePlan(
      PLANS,
      waiting,
      { plan: 'basic', interval: 'month', quantity: 1 },
      '2026-03-17',
    );
    expect(invoice).toBeNull();
    expect(subscription.pendingChange).toBeNull();
  });

  it('changes a trial at once, with nothing to pay', () => {
    const trial = march({ status: 'trialing', trialEnd: '2026-04-01' });
    const { subscription, invoice } = changePlan(
      PLANS,
      trial,
      { plan: 'pro', interval: 'year', quantity: 1 },
      '2026-03-17',
    );
    expect(invoice).toBeNull();
    expect(subscription).toMatchObject({ status: 'trialing', plan: 'pro', interval: 'year' });
  });

  it('switches with nothing to pay when no day is left', () => {
    const { subscription, invoice } = changePlan(
      PLANS,
      march(),
      { plan: 'pro', interval: 'month', quantity: 1 },
      '2026-04-01',
    );
    expect(invoice).toBeNull();
    expect(subscription.plan).toBe('pro');
  });

  it('refuses a change while unpaid or ended', () => {
    const choice = { plan: 'pro', interval: 'month', quantity: 1 } as const;
    for (const status of ['past_due', 'incomplete', 'canceled'] as const) {
      expect(codeOf(() => changePlan(PLANS, march({ status }), choice, '2026-03-17'))).toBe(
        'SUBSCRIPTION_NOT_CHANGEABLE',
      );
    }
  });
});

describe('cancelling', () => {
  it('cancels at the period end, keeping access until then, and can take it back', () => {
    const leaving = cancel(march(), '2026-03-10');
    expect(leaving).toMatchObject({ status: 'active', cancelAtPeriodEnd: true });
    expect(hasAccess(leaving, '2026-03-31')).toBe(true);
    expect(hasAccess(leaving, '2026-04-01')).toBe(false);
    expect(resume(leaving).cancelAtPeriodEnd).toBe(false);
  });

  it('cancels at once when asked, or when nothing was paid', () => {
    expect(cancel(march(), '2026-03-10', { immediately: true })).toMatchObject({
      status: 'canceled',
      endedOn: '2026-03-10',
    });
    for (const status of ['past_due', 'incomplete'] as const) {
      expect(cancel(march({ status }), '2026-03-10').status).toBe('canceled');
    }
    const ended = march({ status: 'canceled', endedOn: '2026-03-01' });
    expect(cancel(ended, '2026-03-10')).toBe(ended);
    expect(codeOf(() => resume(ended))).toBe('SUBSCRIPTION_ENDED');
  });
});

describe('access and discounts', () => {
  it.each([
    ['incomplete', false],
    ['trialing', true],
    ['active', true],
    ['past_due', true],
    ['canceled', false],
  ] as const)('gives a %s subscription access: %s', (status, access) => {
    expect(hasAccess(march({ status }), '2026-03-10')).toBe(access);
  });

  it('sets, removes and checks a discount', () => {
    const discount = { type: 'fixed', value: 1_000, periodsLeft: 3 } as const;
    expect(withDiscount(march(), discount).discount).toEqual(discount);
    expect(withDiscount(march({ discount }), null).discount).toBeNull();
    expect(() => withDiscount(march(), { type: 'percent', value: 0, periodsLeft: null })).toThrow(
      RangeError,
    );
  });
});
