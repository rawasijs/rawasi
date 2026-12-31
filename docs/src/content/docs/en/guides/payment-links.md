---
title: Payment links
description: Ask a customer for an amount with a link they pay from, into your own gateway account, with receipts and refunds.
---

In a project made with payment links (the `payment-links` feature, which needs `accounts`: on by default, or
added later with `pnpm rawasi add payment-links`) you ask a customer for an amount with a link. They open it on
their phone and pay, with no account and no app.

## From asking to the receipt

1. **Make the link:** the customer's name, the amount, and what it is for. A last day to pay, if you want one.
2. **Send it:** by WhatsApp, email or SMS, or copy it.
3. **The customer pays** on the gateway's page. Their card never passes through your app.
4. **They get a receipt** by email when you wrote theirs, you are told, and the link itself becomes the receipt.

Money that came by transfer or in cash is written down with «وصل المبلغ بطريقة أخرى» (it came another way), so
it is not paid twice.

From the phone app you make a link while you are with the customer, send it by WhatsApp or any other app, and see
whether it was paid. Giving money back is on the web alone.

## Connect your gateway

Under **Settings → «بوابة الدفع لعملائك»** (your customers' payment gateway): Moyasar, Tap, PayTabs or HyperPay. Write
the key, try it from the page, then save it. Keys are kept encrypted and never shown again.

- **The money goes to the account the keys belong to.** With [organizations](../organizations/) each has its
  own gateway, so its money reaches it directly. The [subscriptions](../subscriptions/) gateway is another
  thing: that is where organizations pay you.
- **In Moyasar** copy the webhook address from the page into your account's settings there. Tap and PayTabs are
  given it by themselves, when the app is on `https`.
- **In HyperPay** write the entity id of mada, of Visa and Mastercard, or both: the customer picks theirs, and
  types the card in HyperPay's own form on a page of your API's. Put the webhook address in its dashboard with
  the JSON wrapper, and copy its encryption key.
- **While developing** pick «بوابة تجريبية» (a pretend gateway): a page that takes no money, with a button to
  pay and one to decline. It is not there in production.

## Splitting it with Tabby and Tamara

On the same page, beside your gateway or without one. Each is turned on and off by itself with your own account
there, and the customer picks: by card, or split.

- **They ask for more about the customer:** Tamara for a mobile; Tabby for a mobile, an email and an address.
  What the link does not say, the customer writes on the pay page, for that payment alone: it is not kept.
- **Tabby and Tamara decide for each customer.** Whoever is declined is told so, and pays another way.
- **Their webhooks:** give Tabby the address with a secret of yours, and put it in Tamara's partners portal with
  its notification token. Without them the app still asks, when the customer returns and later.
- **Refunds** go through whichever took the money, like any other.

## When a link counts as paid

When the gateway itself says so, for exactly the amount asked. The customer coming back proves nothing. The app
asks the gateway when they return, 10 minutes later and 2 hours later, and takes its webhook, so a payer who
closed the browser is not lost. You can ask it too, from the link's page.

When someone opened two pages and paid on both, whoever made the link is told the second payment's number, to
give it back from the gateway's dashboard.

## Giving money back

All of it or part, with a reason, to the customer's card, through the gateway that took it even if you changed
gateways since.

- **Never more than was paid**, even when two people press at the same moment.
- **When the answer is lost** it is not sent again by itself: you look for it in the gateway's dashboard and say
  what you found.
- **With [approvals](../approvals/)** the team sets who agrees to "Giving back a payment", and over which
  amount. With no path set it is sent at once.

## Invoices and your own records

Every issued [invoice](../invoicing/) has a button on its page that makes a payment link for what is left of
it. Any record of yours can have the same. Tell its kind once, as its module starts:

```ts
import {
  PAYMENT_LINKS,
  type IPaymentLinks,
} from '../payment-links/interfaces/payment-links.interface';

constructor(@Inject(PAYMENT_LINKS) private readonly paymentLinks: IPaymentLinks) {}

onModuleInit() {
  this.paymentLinks.kind('bookings', {
    label: { ar: 'حجز', en: 'Booking' },
    permission: 'bookings:view',
    page: (id) => `/bookings/${id}`,
    read: ({ scopeId, subjectId }) => this.repo.toPay(scopeId, subjectId),
    paid: ({ subjectId }) => this.repo.confirm(subjectId),
  });
}

const link = await this.paymentLinks.ask({ scopeId, kind: 'bookings', subjectId: booking.id });
// { id, url }, or null when there is nothing to pay
```

`read` gives the customer's name and the amount in halalas from the record itself, so nobody types it. `paid`
runs in a background job that is tried again when it fails: write it so that a second run changes nothing. A
record has one link that waits or is paid at a time; when its amount changed, the old one is cancelled. On its
page in the admin:

```tsx
<PaymentCard record={{ subjectType: 'bookings', subjectId: booking.id }} />
```

## Permissions

| Key                            | Opens                                                              |
| ------------------------------ | ------------------------------------------------------------------ |
| `payment-links:view`           | the links, and asking the gateway about them                       |
| `payment-links:create`         | making a link, and sending it                                      |
| `payment-links:update`         | writing down money that came another way, cancelling (people only) |
| `payment-links:refund`         | giving money back (people only)                                    |
| `payment-link-settings:view`   | the gateway in use                                                 |
| `payment-link-settings:update` | setting it and its keys (people only)                              |

The link of a record of yours is seen only by those who may see that record.

## Routes

```text
GET    /api/v1/payment-links                      the links (status, search, or subjectType and subjectId)
GET    /api/v1/payment-links/summary              what waits, and what came this month
POST   /api/v1/payment-links                      a new link
POST   /api/v1/payment-links/records              a link for a record of yours
GET    /api/v1/payment-links/:id                  a link, how it was paid, and what was given back
POST   /api/v1/payment-links/:id/send             send it by email or SMS
POST   /api/v1/payment-links/:id/check            ask the gateway now
POST   /api/v1/payment-links/:id/mark-paid        it came another way
POST   /api/v1/payment-links/:id/cancel           cancel it
POST   /api/v1/payment-links/:id/refunds          give all of it back, or part
GET    /api/v1/payment-links/settings             the gateways (PUT to set one, DELETE to turn off one or all)
GET    /api/v1/payment-links/pay/:token           what the customer sees (no sign-in)
POST   /api/v1/payment-links/pay/:token/checkout  the gateway's page
POST   /api/v1/payment-links/webhook/:scope       the gateway's webhook
```

`pnpm db:demo` adds made-up links in every state, and the pretend gateway with them.
