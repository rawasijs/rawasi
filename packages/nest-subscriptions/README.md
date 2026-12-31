# @rawasi/nest-subscriptions

Subscriptions for a SaaS as a ready NestJS module: the plans, my subscription and its invoices,
the first payment on the gateway's page with the card kept, renewals charged to that card by a
daily run, failed charges tried again and then canceled, the gateway's webhook, and
`@RequiresFeature` for what each plan opens. The rules come from
[`@rawasi/subscriptions`](../subscriptions); the gateways from [`@rawasi/payments`](../payments).
Money is in halalas, VAT included.

```bash
pnpm add @rawasi/nest-subscriptions
```

```ts
// app.module.ts
SubscriptionsModule.forRootAsync({
  inject: [PrismaService, PaymentSettings, Notifier],
  useFactory: (prisma, gateways, notifier) => ({
    store: new PrismaSubscriptionStore(prisma), // templates/prisma or templates/typeorm
    plans: PLANS, // every plan, the ones no longer sold too
    provider: () => gateways.current(), // built per call, so a changed key takes effect at once
    earlierProviders: () => gateways.earlier(), // only if the gateway may change: payments on their way there are still followed
    payerOf: (userId) => users.payer(userId), // Tap asks for the name and an email or mobile
    returnUrl: (invoice) => `${APP_URL}/billing?invoice=${invoice.id}`,
    webhookUrl: `${API_URL}/api/subscriptions/webhook`,
    onInvoicePaid: ({ invoice }) => taxInvoices.issueFrom(invoice), // keep it idempotent
    onInvoiceDue: ({ invoice }) => notifier.send(invoice.subscriberId, 'invoice-due', invoice),
  }),
}),
{ provide: APP_GUARD, useClass: SubscriptionGuard }, // after AuthenticationGuard and PermissionsGuard

// main.ts: the webhook checks the gateway's signature on the raw body
const app = await NestFactory.create(AppModule, { rawBody: true });

// once a day, on one instance (@rawasi/nest-jobs' schedules run once across instances)
await subscriptions.runDue(); // { renewed, paid, failed, ended }
```

```ts
@Get('export')
@RequirePermissions('reports:view')
@RequiresFeature('exports') // 402 SUBSCRIPTION_REQUIRED, or 403 PLAN_FEATURE_MISSING
exportReport() {}

// in a service: await subscriptions.hasFeature(subscriberId, 'exports'), access(subscriberId)
```

## Routes

| Route                                            | Permission             | What                                                          |
| ------------------------------------------------ | ---------------------- | ------------------------------------------------------------- |
| `GET /subscriptions/plans`                       | none                   | The plans, with prices, trial days, features and limits       |
| `GET /subscriptions/mine`                        | `subscriptions:view`   | My subscription, its plan, the invoice to pay, my access      |
| `POST /subscriptions/mine`                       | `subscriptions:update` | Subscribe: a trial, or the first invoice to pay               |
| `POST /subscriptions/mine/change`                | `subscriptions:update` | Plan, interval or quantity: dearer now, cheaper at period end |
| `POST /subscriptions/mine/cancel`, `/resume`     | `subscriptions:update` | Cancel at the period's end (or `immediately`), take it back   |
| `DELETE /subscriptions/mine/card`                | `subscriptions:update` | Forget the kept card, here and at the gateway                 |
| `GET /subscriptions/mine/invoices`               | `subscriptions:view`   | My invoices, newest first, paged                              |
| `POST /subscriptions/mine/invoices/:id/checkout` | `subscriptions:update` | The gateway's page for an open invoice                        |
| `POST /subscriptions/mine/invoices/:id/confirm`  | `subscriptions:update` | Back from the page: ask the gateway what became of it         |
| `POST /subscriptions/webhook`                    | none (signed)          | The gateway's webhook                                         |
| `GET /subscriptions`                             | `subscriptions:manage` | Every subscription, for the people who run the service        |
| `POST /subscriptions/invoices/:id/resolve`       | `subscriptions:manage` | An invoice set aside: `paid` or `unpaid`                      |

A subscriber has one trial: subscribing again after a cancellation starts with an invoice (pass
`trial: true` to `subscribe()` to give another). While an invoice is open the plan is not changed
(409 `SUBSCRIPTION_NOT_CHANGEABLE`).

Give `view` and `update` to everyone who pays and `manage` to the people who run the service, or
rename them with `permissions`. Who pays is the user (`user.userId ?? user.id`); for subscriptions
per organization, the organization the request acts in:
`subscriberOf: (_user, request) => organizationOf(request).id` with
[`@rawasi/nest-organizations`](../nest-organizations), whose `subscriptions:view` and
`subscriptions:update` are then organization keys and `subscriptions:manage` the platform's.

## Cards

The first invoice is paid on the gateway's page. Tap and PayTabs keep the card there
(`keepsCardOnPaymentPage`), and the module keeps its reference with the subscription: never a card
number. Moyasar keeps a card from its payment form on your own page: check the form's token, then
`await subscriptions.keepCard(subscriberId, await moyasar.savedCard(token))`. With no kept card,
each renewal's invoice waits for a payment by link (`onInvoiceDue`).

## What happens when

| The gateway says                                                         | The module                                                                                      |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| Paid (on the page, a card's charge, or its webhook)                      | The invoice is paid once, however often it is told; `onInvoicePaid`                             |
| Declined                                                                 | `past_due`, tried again after 1, 3 and 7 days (`retryDays`), then canceled and the invoice void |
| Nothing: it did not take the charge                                      | The same charge again the next day, not counted against the payer                               |
| Pending                                                                  | Asked about the next day; its webhook may settle it first                                       |
| No answer from a gateway that does not dedupe a repeat (PayTabs)         | Set aside (`attention`, logged): a person checks the dashboard and resolves it                  |
| Paid for an invoice already paid or void (a second page, a late payment) | Logged with the payment's id: refund it                                                         |

Every payment made for an invoice is kept with it, so a payer who opened the page twice is matched
whichever page they paid on. Saves carry a version and an invoice is settled only while it is open,
so the webhook and the daily run can meet on the same subscription safely.

## Store

`SubscriptionStore` is three tables: subscriptions, their invoices, and the payments made for them.
`templates/prisma` and `templates/typeorm` have the models, migrations and repositories
(`PrismaSubscriptionStore`, `TypeOrmSubscriptionStore`), tested against PostgreSQL.

Codes: `SUBSCRIPTION_EXISTS`, `SUBSCRIPTION_REQUIRED`, `PLAN_FEATURE_MISSING`, `INVOICE_NOT_OPEN`,
`PAYMENT_UNAVAILABLE`, `PAYMENT_NOT_CONFIGURED`, and the core's (`PLAN_NOT_FOUND`,
`SUBSCRIPTION_ENDED`, …).

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
