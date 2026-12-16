# @rawasi/payments

Saudi payment gateways behind one port, in halalas: a payment page, asking what became of a
payment, refunds, and webhooks that are verified before anything is believed.

```bash
pnpm add @rawasi/payments
```

| Gateway                                  | The payer pays on                                                       | A webhook is believed after                              |
| ---------------------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------------- |
| `HyperPay`                               | your own page, in HyperPay's card form (mada, Visa, Mastercard)         | it opens with your key (AES-GCM)                         |
| `Moyasar`                                | Moyasar's page: mada, Visa, Mastercard, Apple Pay, Samsung Pay, STC Pay | its secret token matches, and Moyasar is asked           |
| `Tap`                                    | Tap's page, with every method the account has                           | its `hashstring` (HMAC with your secret key)             |
| `PayTabs`                                | PayTabs' page                                                           | its `signature` (HMAC of the body, your server key)      |
| `Geidea`                                 | Geidea's page                                                           | Geidea is asked for the order                            |
| `Aps` (Amazon Payment Services, PayFort) | APS' page, reached by posting a signed form                             | its signature (your SHA response phrase)                 |
| `Tabby`                                  | Tabby's page: pay in four                                               | its secret header matches, and Tabby is asked            |
| `Tamara`                                 | Tamara's page: split in payments                                        | its token (your notification token), and Tamara is asked |

HyperPay runs in a store project today. The others are built from each gateway's official
documentation and tested against a stand-in for it, not yet against its own sandbox. What is sent
to Tabby, Tamara, Tap and Geidea is checked against the API schemas they publish, field by field,
and PayTabs' return signature is pinned to the example in PayTabs' documentation. Run a payment
through a gateway's sandbox before you take money with it.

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
  orderReference: invoice.number, // how it is found in the gateway's dashboard
  description: `Invoice ${invoice.number}`,
  returnUrl: `https://app.example.com/invoices/${invoice.id}/paid`,
  webhookUrl: 'https://app.example.com/webhooks/payments', // Tap, PayTabs, Geidea take it here
  customer: { givenName: 'نورة', surname: 'القحطاني', email: payer.email, phone: payer.mobile },
});

// 2. Send the payer there: `redirectUrl` for most gateways, `form` for APS (render its hidden
//    fields and post it), `widget` for HyperPay (its card form on your page, below).

// 3. The payer comes back to `returnUrl`. Coming back proves nothing: ask the gateway.
const event = await provider.lookup(payment.providerId, payment.reference);

// 4. The gateway's webhook, with the raw body. Null is not the gateway's: answer 401.
const event = await provider.verifyWebhook(req.rawBody, req.headers);
if (!event) throw new UnauthorizedException();

// 3 and 4 alike: act once per event.eventId, and only on the amount the payment was for.
if (event.outcome === 'succeeded' && amountMatches(event, payment)) {
  await payments.markPaid(payment.id, event.eventId, { ...payment.reference, ...event.reference });
}

// 5. A refund, whole or part, with your own id for it.
await provider.refund({ reference: payment.reference, amount: 5_000, refundReference: `RF-${id}` });
```

`outcome` is `succeeded` (the money is taken; a payment you refunded later still says so),
`failed` (declined, cancelled or expired: the payer may start a new payment), `pending` (ask again
later) or `ignored` (a refund notice or a test ping: answer 200, do nothing). Merge each event's
`reference` into the one you keep: it carries the ids a refund needs.

## Each gateway's settings

```ts
new HyperPay({
  accessToken: env.HYPERPAY_ACCESS_TOKEN,
  entities: { mada: env.HYPERPAY_ENTITY_MADA, card: env.HYPERPAY_ENTITY_CARD },
  webhookKey: env.HYPERPAY_WEBHOOK_KEY, // 64 hex characters
  test: true, // eu-test.oppwa.com
});
new Moyasar({ secretKey, webhookSecret }); // hosted checkouts are turned on per account: ask Moyasar
// A new Moyasar webhook's one-time verification code is sent back for you as it arrives.
new Tap({ secretKey }); // the same key signs Tap's webhooks
new PayTabs({ profileId, serverKey, region: 'sa' }); // secure.paytabs.sa
new Geidea({ publicKey, apiPassword, region: 'sa' }); // needs `webhookUrl` on every payment
new Aps({
  accessCode,
  merchantIdentifier,
  requestPhrase,
  responsePhrase,
  shaType: 'sha256',
  test: true,
});
new Tabby({ secretKey, merchantCode, region: 'sa', webhookSecret, webhookHeader: 'x-auth-key' });
new Tamara({ apiToken, notificationToken, test: true });
```

`method` offers one of a gateway's own methods instead of all of them: HyperPay `mada` (the
default) or `card`; Moyasar `creditcard`, `applepay`, `stcpay`; Tap a source (`src_sa.mada`);
PayTabs a payment method (`mada`); APS a payment option (`MADA`).

HyperPay's card form goes on your own pay page:

```html
<script
  src="{session.widget.scriptUrl}"
  integrity="{session.widget.integrity}"
  crossorigin="anonymous"
></script>
<form
  action="https://app.example.com/pay/done"
  class="paymentWidgets"
  data-brands="{session.widget.brands}"
></form>
```

On HyperPay's test server its own rules apply: `testMode=EXTERNAL`, a 3-D Secure 2 flag, and whole
riyals, so the amounts it reports are not checked. Ask about one checkout at most every
`HYPERPAY_LOOKUP_SPACING_MS`.

## Buy now, pay later: Tabby and Tamara

They weigh the payer before they offer to split, so they need more: the payer's name, phone (and
email for Tabby), the order's `items` (each with a `category` for Tabby), `history` (when the payer
registered with you and how many orders they paid) and, for Tabby, the `shipping` address. What is
missing is named at once, as `PAYMENT_DETAILS_MISSING`. Tabby may decline the payer before its
page: `PAYMENT_DECLINED`, offer another way to pay.

What the payer approves is taken by `lookup`, so it reads `succeeded`: Tabby's payment is captured
in full, Tamara's order is authorised (Tamara counts it paid then). Tamara captures it, which tells
it the order was delivered, on its own: turn on auto-capture in Tamara's portal, or Tamara does it
21 days after authorising. A refund before then cancels the amount instead; the payer gets the same
back.

## Kept cards: charging without the payer

For a subscription's renewals: the payer agrees once, the card is kept at the gateway, and later
charges need nobody (merchant-initiated, no 3-D Secure). Moyasar, Tap and PayTabs do it; the
gateway turns it on for your account (Moyasar's tokenization, Tap's Save Card, PayTabs' Recurring
mode). Keep the `SavedCard` with the payer: the gateway's ids, never the card's number.

```ts
import { chargesSavedCards } from '@rawasi/payments';

// 1. Keep it with a paid payment. Tap and PayTabs: on their page, with `saveCard`. Tell the payer
//    on your page that the card will be charged for each renewal.
await tap.createPayment({ ...input, saveCard: true });
const event = await tap.lookup(payment.providerId); // or the webhook
if (event.outcome === 'succeeded' && event.savedCard)
  await payers.keepCard(payer.id, event.savedCard);

//    Moyasar: its payment form on your own page keeps it (`credit_card: { save_card: true }`)
//    and hands your page a token. Check it with Moyasar before keeping it:
const card = await moyasar.savedCard(tokenFromTheForm); // PAYMENT_DECLINED if not verified

// 2. Charge it, the payer absent.
if (chargesSavedCards(provider)) {
  const charge = await provider.chargeSavedCard({
    card,
    amount: invoice.total,
    chargeReference: `${invoice.number}-${attempt}`, // new for each charge
    description: `Pro plan, ${month}`,
    returnUrl: 'https://app.example.com/billing', // Moyasar and Tap ask for one
    customer: payer, // Tap needs the given name and the email or mobile
  });
  // succeeded | failed (declined: the card stays; try another day) | pending (lookup later)
}

// 3. The payer removes the card, or leaves.
await provider.deleteSavedCard(card);
```

No answer to a charge: Moyasar and Tap take `chargeReference` as an idempotency key, so the same
charge may be sent again with it (`PAYMENT_PROVIDER_UNREACHABLE`, retriable). PayTabs does not:
`CHARGE_OUTCOME_UNKNOWN`, check its dashboard before charging again. The other gateways refuse
`saveCard` rather than ignore it. Tap's bodies are checked against its published schemas like the
rest (`schema-check`).

## Errors

Every failure is a `PaymentError` with a `code` from `PAYMENT_ERROR_CODES`; add them to your error
codes. A refused key is `PAYMENT_NOT_CONFIGURED`, never a declined payment. `retriable` is true when
the same call may be made again: no answer came, or the gateway treats a repeated refund as the
same one (Tap, Tabby, Tamara, with the same `refundReference`). Elsewhere a refund with no answer
is `REFUND_OUTCOME_UNKNOWN`: it may have been made, so check the gateway's dashboard before sending
it again.

`toDecimalAmount` / `fromDecimalAmount` convert minor units in each currency's scale (SAR 2 digits,
KWD 3) on the digits, never through a float.

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
