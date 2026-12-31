---
title: Webhooks
description: Tell your accounting system, Zapier or any system of yours what happens in your project, at once, signed and tried again.
---

A project made with this feature (`webhooks`, which needs `accounts`: on by default, or added later with
`pnpm rawasi add webhooks`) tells your other systems what happens in it as it happens: a link paid, an invoice
issued, a record added.

When the other system is the one that asks, give it a key under [connections](../connections/) instead.

## Add a system

Under **Settings → «إشعارات الأنظمة الأخرى»** (webhooks):

1. **Write its name and address**, starting with `https`, and pick what it is told of.
2. **Copy the signing secret** into the other system. It is shown once; make another whenever you like.
3. **Send a test** and see how it answers.

With [organizations](../organizations/) each has its own systems, told only of what is theirs. Nobody picks an
event of records they may not view.

## What it can be told of

| Event                                                      | When                                 |
| ---------------------------------------------------------- | ------------------------------------ |
| `payment-links.paid`, `payment-links.refunded`             | a link paid, or money given back     |
| `approvals.approved`, `approvals.rejected`                 | a request approved or refused        |
| `invoicing-invoices.issued`, `invoicing-invoices.credited` | an invoice or a credit note issued   |
| `<resource>.created`, `.updated`, `.deleted`               | the records of each generated module |

Rows imported from an Excel file are not told of one by one.

## What arrives

A `POST` with the record's id and what can be acted on at once. **No name, mobile or email**: the other system
reads those from the API with its own key.

```json
{
  "id": "0b8f…",
  "event": "payment-links.paid",
  "createdAt": "2027-01-15T09:30:00.000Z",
  "scopeId": "7d1c…",
  "data": { "id": "5e2a…", "reference": "PL-7K2M9QX", "amount": 150000, "via": "gateway" }
}
```

`id` is the delivery's own, the same in every try: when it arrives twice, act once.

## Check that it came from your app

```ts
import { createHmac, timingSafeEqual } from 'node:crypto';

// rawBody: the text as it came, before it is read as JSON
function isOurs(header, rawBody, secret) {
  const { t, v1 } = Object.fromEntries(header.split(',').map((p) => p.split('=')));
  if (Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const expected = createHmac('sha256', secret).update(`${t}.${rawBody}`).digest('hex');
  return v1?.length === expected.length && timingSafeEqual(Buffer.from(v1), Buffer.from(expected));
}
```

The signature is in `x-webhook-signature`, with `x-webhook-event` and `x-webhook-delivery` beside it.

## When it does not arrive

A 2xx within 10 seconds means it arrived. Anything else is tried again after a minute, then 5 and 30 minutes,
then 2 and 12 hours. After 20 failures in a row nothing more is sent to that system, and whoever added it is
told.

The **«ما أُرسل»** (sent) page has every delivery of the last 30 days, how it was answered, and a button to send
it again.

## An event of your own

Generated modules are ready. Something of your project's is named once, and said after the change is saved:

```ts
import { WEBHOOKS, type IWebhooks } from '../webhooks/interfaces/webhooks.interface';

constructor(@Inject(WEBHOOKS) private readonly webhooks: IWebhooks) {}

onModuleInit() {
  this.webhooks.kind('bookings', { confirmed: { ar: 'تأكد حجز', en: 'Booking confirmed' } });
}

await this.webhooks.happened('bookings', 'confirmed', {
  scopeId,
  once: booking.id,
  data: { id: booking.id, number: booking.number },
});
```

It never throws: what was saved stands, told or not. `once` is for what may be said twice: it is sent once.

## Permissions

`webhooks:view` for the systems and what they were sent; `webhooks:create`, `webhooks:update` and
`webhooks:delete` to add, change and delete them, for people only.

## Routes

```text
GET    /api/v1/webhooks/events                             what there is to be told of
GET    /api/v1/webhooks                                    the systems
POST   /api/v1/webhooks                                    a new one, its secret shown once
PATCH  /api/v1/webhooks/:id                                change it or turn it off (GET to read, DELETE to delete)
POST   /api/v1/webhooks/:id/secret                         another secret
POST   /api/v1/webhooks/:id/test                           a test now
GET    /api/v1/webhooks/:id/deliveries                     what it was sent
POST   /api/v1/webhooks/:id/deliveries/:deliveryId/send    send it again
```
