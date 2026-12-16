---
title: Payment gateways
description: Saudi payment gateways behind one port, in halalas. A payment page, what became of a payment, refunds, and webhooks verified before anything is believed.
---

`@rawasi/payments` puts every Saudi payment gateway behind one port, `PaymentProvider`. Amounts are
in halalas, VAT included. You pick the gateway in your project's settings; the rest of the code
stays the same.

| Gateway                                  | The payer pays on                                                       | A webhook is believed after                              |
| ---------------------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------------- |
| `HyperPay`                               | your own page, in HyperPay's card form (mada, Visa, Mastercard)         | it opens with your key (AES-GCM)                         |
| `Moyasar`                                | Moyasar's page: mada, Visa, Mastercard, Apple Pay, Samsung Pay, STC Pay | its secret token matches, and Moyasar is asked           |
| `Tap`                                    | Tap's page, with every method the account has                           | its `hashstring` (HMAC with your secret key)             |
| `PayTabs`                                | PayTabs' page                                                           | its `signature` (HMAC of the whole body)                 |
| `Geidea`                                 | Geidea's page                                                           | Geidea is asked for the order                            |
| `Aps` (Amazon Payment Services, PayFort) | APS' page, reached by posting a signed form                             | its signature (your SHA response phrase)                 |
| `Tabby`                                  | Tabby's page: pay in four                                               | its secret header matches, and Tabby is asked            |
| `Tamara`                                 | Tamara's page: split in payments                                        | its token (your notification token), and Tamara is asked |

HyperPay runs in a store project today. The others are built from each gateway's official
documentation and tested against a stand-in for it, not yet against the gateway's own sandbox.
What is sent to Tabby, Tamara, Tap and Geidea is checked against the API schemas they publish,
field by field, and PayTabs' return signature matches the example in PayTabs' documentation. Run a
payment through a gateway's sandbox before you take money with it.

## The flow, the same for every gateway

```ts
import { Moyasar, amountMatches, type PaymentProvider } from '@rawasi/payments';

// Build the provider per request from your settings, so a key changed there takes effect at once.
const provider: PaymentProvider = new Moyasar({
  secretKey: env.MOYASAR_SECRET_KEY,
  webhookSecret: env.MOYASAR_WEBHOOK_SECRET,
});

// 1. The payment. Keep `id` and `reference` with your payment row.
const session = await provider.createPayment({
  amount: invoice.total, // halalas, VAT included
  orderReference: invoice.number,
  description: `Invoice ${invoice.number}`,
  returnUrl: `https://app.example.com/invoices/${invoice.id}/paid`,
  webhookUrl: 'https://app.example.com/webhooks/payments', // Tap, PayTabs and Geidea take it here
  customer: { givenName: 'Noura', surname: 'Alqahtani', email: payer.email, phone: payer.mobile },
});

// 2. Send the payer there: `redirectUrl` for most gateways, `form` for APS (render its hidden
//    fields and post it), `widget` for HyperPay (its card form on your page).

// 3. The payer coming back to your page proves nothing: ask the gateway.
const event = await provider.lookup(payment.providerId, payment.reference);

// 4. The gateway's webhook, with the raw body. Null means it is not the gateway's: answer 401.
const event = await provider.verifyWebhook(req.rawBody, req.headers);
if (!event) throw new UnauthorizedException();

// 3 and 4 alike: act once per eventId, and only on the amount the payment was for.
if (event.outcome === 'succeeded' && amountMatches(event, payment)) {
  await payments.markPaid(payment.id, event.eventId, { ...payment.reference, ...event.reference });
}

// 5. A refund, whole or part, with your own id for it.
await provider.refund({ reference: payment.reference, amount: 5_000, refundReference: `RF-${id}` });
```

`outcome` has four values:

- `succeeded`: the money is taken. A payment you refunded later still says so: refunds are yours.
- `failed`: declined, cancelled or expired. The payer may start a new payment.
- `pending`: not known yet. Ask again later.
- `ignored`: about something else, such as a refund notice or a test ping. Answer 200 and do
  nothing.

Merge each event's `reference` into the one you keep: it carries the ids a refund needs.

## Why some webhooks are checked with the gateway

Some gateways sign the content of the webhook itself: HyperPay, Tap, PayTabs and APS. Their
webhooks are believed once the signature checks out.

The others do not vouch for the content:

- Moyasar: the secret token travels inside the body. When Moyasar sends a new webhook's one-time
  verification code (sent once, and without it no event arrives), it is sent back for you.
- Tabby: a fixed header.
- Tamara: the token (JWT) does not cover the body.
- Geidea: how its signature is built is not clear in its documentation.

Their webhooks are treated as notices: the gateway is asked about the payment with your keys, and
its answer is returned, not the webhook's word. Tabby and Moyasar recommend this in their own docs.

## Buy now, pay later: Tabby and Tamara

Both weigh the payer before they offer to split, so they need more:

- The payer's name and phone, and email for Tabby.
- The order's `items`, each with a `category` for Tabby.
- `history`: when the payer registered with you, and how many orders they paid before.
- The `shipping` address, for Tabby.

What is missing is named all at once, as `PAYMENT_DETAILS_MISSING`. If Tabby declines the payer
before its page, you get `PAYMENT_DECLINED`: offer another way to pay.

What the payer approves is taken inside `lookup`, so it reads `succeeded`:

- Tabby: the payment is captured in full.
- Tamara: the order is authorised, and Tamara counts it paid from then.

Capturing a Tamara order tells Tamara it was delivered. Turn on auto-capture in Tamara's portal, or
Tamara captures it 21 days after authorising. A refund before then cancels the amount from the
order instead; the payer gets the same back.

## Kept cards: charging without the payer

For a subscription's renewals: the payer agrees once, the gateway keeps the card, and later charges
need nobody (merchant-initiated, no 3-D Secure). Moyasar, Tap and PayTabs do it, once the gateway
turns it on for your account (Moyasar's tokenization, Tap's Save Card, PayTabs' Recurring mode).
Keep the `SavedCard` with the payer: the gateway's ids, never the card's number.

```ts
// 1. Keep it with a paid payment. Tap and PayTabs: on their page, with saveCard. Tell the payer
//    on your page that the card will be charged for each renewal.
await tap.createPayment({ ...input, saveCard: true });
const event = await tap.lookup(payment.providerId); // or the webhook
if (event.outcome === 'succeeded' && event.savedCard)
  await payers.keepCard(payer.id, event.savedCard);

//    Moyasar: its payment form on your own page keeps it (credit_card: { save_card: true }) and
//    hands your page a token. Check it with Moyasar before keeping it:
const card = await moyasar.savedCard(tokenFromTheForm); // PAYMENT_DECLINED if not verified

// 2. Charge it, the payer absent.
if (chargesSavedCards(provider)) {
  const charge = await provider.chargeSavedCard({
    card,
    amount: invoice.total,
    chargeReference: `${invoice.number}-${attempt}`, // new for each charge
    returnUrl: 'https://app.example.com/billing', // Moyasar and Tap ask for one
    customer: payer, // Tap needs the given name and the email or mobile
  });
  // succeeded | failed (declined: the card stays; try another day) | pending (lookup later)
}

// 3. The payer removes the card, or leaves.
await provider.deleteSavedCard(card);
```

No answer to a charge: Moyasar and Tap take `chargeReference` as an idempotency key, so send the
same charge again with it (`PAYMENT_PROVIDER_UNREACHABLE`). PayTabs does not: `CHARGE_OUTCOME_UNKNOWN`,
check its dashboard before charging again. The other gateways refuse `saveCard` rather than ignore
it.

## Errors

Every failure is a `PaymentError` with a `code` from `PAYMENT_ERROR_CODES`. Add these codes to your
project's error codes. A refused key is `PAYMENT_NOT_CONFIGURED`, never a declined payment.

`retriable` is true when the same call may be made again, in two cases:

- No answer came from the gateway.
- The gateway treats a repeated refund as the same one: Tap, Tabby and Tamara, with the same
  `refundReference`.

With the other gateways, a refund with no answer is `REFUND_OUTCOME_UNKNOWN`. It may have been
made, so check the gateway's dashboard before sending it again.
