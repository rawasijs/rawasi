# @rawasi/subscriptions

Subscriptions for a SaaS, in halalas: plans with monthly and yearly prices, trials, renewals on a
fixed day of the month, upgrades charged for the days left, downgrades at the period's end, failed
payments tried again then canceled, discounts, features and limits.

Pure: no database, no gateway, no clock. You keep each subscription in your own row, call these
functions with `today` (a civil date in Riyadh), save what they give back, and charge each invoice
they give through your gateway.

```bash
pnpm add @rawasi/subscriptions
```

## Plans

```ts
import type { Plan } from '@rawasi/subscriptions';

export const PLANS: Plan[] = [
  {
    key: 'basic',
    name: { ar: 'الأساسية', en: 'Basic' },
    prices: [
      { interval: 'month', amount: 9_900 }, // 99 SAR a month, VAT included
      { interval: 'year', amount: 99_000 },
    ],
    features: ['reports'],
    limits: { users: 3 },
  },
  {
    key: 'pro',
    name: { ar: 'الاحترافية', en: 'Pro' },
    prices: [{ interval: 'month', amount: 29_900 }],
    trialDays: 14,
    features: ['reports', 'api'],
    limits: { users: 20 },
  },
];

hasFeature(findPlan(PLANS, sub.plan), 'api'); // what the plan opens
limitOf(findPlan(PLANS, sub.plan), 'users'); // 20, or null for no limit
```

`amount` is per unit: a subscription's `quantity` (seats, branches) multiplies it. Keep a plan in
the list after you stop selling it: the subscriptions on it still renew.

## The flow

```ts
import {
  subscribe,
  dueAction,
  renew,
  paymentSucceeded,
  paymentFailed,
  hasAccess,
} from '@rawasi/subscriptions';

const today = businessToday(new Date()); // @rawasi/shared: the date in Riyadh

// 1. Subscribe. With trial days: `trialing`, nothing to charge until `trialEnd`.
//    Without: `incomplete`, with the first period's invoice.
const { subscription, invoice } = subscribe(
  PLANS,
  { plan: 'basic', interval: 'month', quantity: 1 },
  { today },
);
await subscriptions.save({ ...subscription, customerId });

// 2. Every invoice: charge `invoice.total` (VAT included), issue your tax invoice from
//    `invoice.lines`, then record what happened. A total of zero is already counted as paid.
//    A renewal charges the card kept with the first payment (@rawasi/payments' chargeSavedCard).
const paid = await charge(customer, invoice.total);
await subscriptions.save(paid ? paymentSucceeded(row) : paymentFailed(row, today));

// 3. Daily: renew what has come to its renewal date, and try failed charges again.
for (const row of await subscriptions.all()) {
  const due = dueAction(row, today); // 'renew' | 'retry' | null
  if (due === 'renew') {
    const next = renew(PLANS, row, today); // the next period and its invoice, or the end of a
    // cancelled one; a subscription more than a period behind needs one call per period
  }
  if (due === 'retry') {
    // charge the open invoice again
  }
}

// 4. Anywhere: may this customer use the plan today?
hasAccess(row, today);
```

| Status       | Means                                                        | Access |
| ------------ | ------------------------------------------------------------ | ------ |
| `incomplete` | Started without a trial; the first invoice is not paid yet   | no     |
| `trialing`   | Trying the plan until `trialEnd`                             | yes    |
| `active`     | In a period it pays for                                      | yes    |
| `past_due`   | A renewal's charge failed; tried again 1, 3 and 7 days later | yes    |
| `canceled`   | Ended on `endedOn` (cancelled, or the last retry failed)     | no     |

A renewal that fails becomes `past_due`, tried again after 1, 3 and 7 days (`retryOn`), then
canceled: pass your own days as `paymentFailed`'s third argument. A first invoice that fails stays
`incomplete` for the payer to try again. A charge the gateway did not take (no answer, nothing
charged) is not the payer's failure: `paymentDeferred(row, today)` tries it again the next day
(`dueAction` gives `retry`), keeping the status and counting nothing.

## Periods

Paid periods start on the anchor's day of the month: the subscription day, or the day a trial
ends. From the 31st, the period ends on 28 or 29 February, then 31 March (`periodBoundary`,
`nextBoundary`). `periodEnd` is the renewal date, not included in the period.

## Changing plan, seats or interval

```ts
const { subscription, invoice } = changePlan(
  PLANS,
  row,
  { plan: 'pro', interval: 'month', quantity: 1 },
  today,
);
```

- A dearer choice in the same interval (another plan, more seats) starts at once. The invoice
  gives back the days left on the old choice (`unused`, negative) and charges them on the new
  (`remaining`): from Basic to Pro with 15 of 31 days left, −47.90 and +144.68, so 96.78.
- A cheaper or equal choice, or another interval, waits in `pendingChange` and starts at the
  next renewal. Choosing the current plan again drops it.
- While trialing, the change is made at once, with nothing to pay.

## Cancelling

```ts
cancel(row, today); // at the period's end: access until then; resume(row) takes it back
cancel(row, today, { immediately: true }); // now, without a refund
```

A subscription not paid for (`incomplete`, `past_due`) ends at once.

## Discounts

```ts
// Check the coupon first (@rawasi/accounting's evaluateCoupon), then:
subscribe(PLANS, choice, { today, discount: { type: 'percent', value: 2_000, periodsLeft: 3 } });
withDiscount(row, { type: 'fixed', value: 5_000, periodsLeft: null }); // every period
```

A discount comes off each period invoice (a `discount` line) until `periodsLeft` runs out; null
keeps it. It does not come off an upgrade's invoice.

## Errors

`SubscriptionError` with a `code`: `PLAN_NOT_FOUND`, `PLAN_PRICE_NOT_FOUND`,
`SUBSCRIPTION_QUANTITY_INVALID`, `SUBSCRIPTION_ENDED`, `SUBSCRIPTION_NOT_CHANGEABLE`
(`SUBSCRIPTION_ERROR_CODES`). Add them to your project's `ERROR_CODES`.

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
