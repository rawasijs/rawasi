---
title: Subscriptions
description: Monthly and yearly plans, trials, renewals charged to the kept card, failed payments tried again, ready in the project from day one.
---

Every project that starts from Rawasi has subscriptions ready: a «my subscription» page in the web
and phone apps, the plans, payment on the gateway's page, and the daily renewals. Every amount is in
halalas, VAT (15%) included.

Three packages work together:

| Package                      | What it does                                                                                 |
| ---------------------------- | -------------------------------------------------------------------------------------------- |
| `@rawasi/subscriptions`      | The rules only: plans, periods, trials, renewals, upgrades for the days left, retries        |
| `@rawasi/payments`           | The gateways: the payment page, keeping the card, charging it later without the payer        |
| `@rawasi/nest-subscriptions` | The ready NestJS module: the routes, the daily run, the gateway's webhook, the feature guard |

## Plans

The plans are in `apps/api/src/modules/billing/plans.ts`, priced per unit, monthly or yearly:

```ts
export const PLANS: Plan[] = [
  {
    key: 'basic',
    name: { ar: 'الأساسية', en: 'Basic' },
    prices: [
      { interval: 'month', amount: 4_900 }, // 49 SAR a month, VAT included
      { interval: 'year', amount: 49_000 },
    ],
    limits: { members: 5 }, // the organization's people, invitations waiting included
  },
  {
    key: 'pro',
    name: { ar: 'الاحترافية', en: 'Pro' },
    prices: [{ interval: 'month', amount: 14_900 }],
    trialDays: 14, // a free trial, nothing charged until it ends
    features: ['exports'],
  },
];
```

Keep a plan you stopped selling: the subscriptions on it still renew.

## The gateway

Pick the gateway in the admin (**Settings → App services**, «خدمات التطبيق»), or in `apps/api/.env`; the
admin's comes first:

| `PAYMENT_DRIVER` | Renewals                                                   | Keys                                                    |
| ---------------- | ---------------------------------------------------------- | ------------------------------------------------------- |
| `tap`            | The card is kept on Tap's page; each renewal charges it    | `PAYMENT_SECRET_KEY`                                    |
| `paytabs`        | The card is kept on PayTabs' page; each renewal charges it | `PAYMENT_SECRET_KEY` (server key), `PAYMENT_PROFILE_ID` |
| `moyasar`        | Each renewal is paid by a link emailed to the payer        | `PAYMENT_SECRET_KEY`, `PAYMENT_WEBHOOK_SECRET`          |
| `none`           | No payments (a plan with trial days still starts)          | none                                                    |

`API_URL` is the API's public address: Tap and PayTabs send their webhooks to
`/api/v1/subscriptions/webhook` there. Try a payment on the gateway's sandbox before taking real
money, and make sure Save Card is turned on for your Tap account, and recurring payments for your
PayTabs profile.

**Changing the gateway** takes effect at once. Payments begun at the one before are followed there, and
its webhooks still taken. Whoever's card was kept there pays the next renewal by a link in their email,
and the card is then kept at the new one. Do not revoke the old gateway's keys before its payments are
done.

## The cycle

1. The payer picks a plan. Without a trial: an `incomplete` subscription and its first invoice, paid
   on the gateway's page, the card kept. With one: `trialing`, nothing paid until it ends.
2. Back from the gateway's page, the «my subscription» page has the API ask the gateway about the
   payment. The gateway's webhook comes too; whichever is first is enough: each payment counts once.
3. Every morning (`run-renewals` in `jobs/schedules.ts`) what has come to its renewal date renews,
   charged to the kept card.
4. A declined charge: `past_due`, tried again after one, three and seven days, the payer emailed a
   link. Then the subscription is canceled and the invoice void.

| What the gateway says                                   | What happens                                                            |
| ------------------------------------------------------- | ----------------------------------------------------------------------- |
| Paid                                                    | The invoice is paid once, however often it is told                      |
| Declined                                                | `past_due`, tried again after 1, 3 and 7 days, then canceled            |
| Nothing: it did not take the charge                     | The same charge again tomorrow, not counted against the payer           |
| Pending                                                 | Asked about tomorrow; its webhook may settle it first                   |
| No answer from a gateway that does not dedupe (PayTabs) | The invoice is set aside: a person checks the dashboard and resolves it |
| A payment for an invoice already paid or void           | Logged with its id: refund it                                           |

## What each plan opens

```ts
@Get('export')
@RequirePermissions('reports:view')
@RequiresFeature(FEATURES.exports) // 402 without a subscription, 403 when the plan lacks it
exportReport() {}
```

## Who pays

The organization the request acts in (`x-organization-id`): each has one subscription. Its owners
and managers hold `subscriptions:update` (subscribe, change the plan, cancel), its members
`subscriptions:view` (the subscription and its invoices), and the app's staff
`subscriptions:manage`: every subscription, and resolving the invoices set aside. The invoice-due
email goes to the organization's owners, and the plan's `limits.members` caps its people.

On each invoice paid (`onInvoicePaid`), issue your tax invoice from its lines with
`@rawasi/invoicing` and `@rawasi/zatca`.
