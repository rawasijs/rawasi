# @rawasi/payments

Payment gateways behind one port, in halalas: checkout, asking what became of a payment,
refunds and verified webhooks. HyperPay (mada, Visa, Mastercard) today.

```bash
pnpm add @rawasi/payments
```

```ts
import { HyperPay, amountMatches } from '@rawasi/payments';

const hyperpay = new HyperPay({
  accessToken: env.HYPERPAY_ACCESS_TOKEN,
  entities: { mada: env.HYPERPAY_ENTITY_MADA, card: env.HYPERPAY_ENTITY_CARD },
  webhookKey: env.HYPERPAY_WEBHOOK_KEY, // 64 hex characters, from HyperPay's webhook settings
  test: env.HYPERPAY_TEST === 'true', // eu-test.oppwa.com
});

// 1. The checkout. Keep `id` and `reference` with your payment row.
const session = await hyperpay.createPayment({
  amount: invoice.total, // halalas, VAT included
  orderReference: invoice.number, // how it is found in HyperPay's dashboard
  method: 'mada', // or 'card' (Visa and Mastercard)
  customer: { email: payer.email },
});
```

2. Your pay page draws HyperPay's card form, so card data never reaches your server:

```html
<script>
  var wpwlOptions = { locale: 'ar' };
</script>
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

```ts
// 3. The payer comes back to the form's action with ?id=<checkout id>. Their return proves
// nothing: ask HyperPay (at most every HYPERPAY_LOOKUP_SPACING_MS for one checkout).
const event = await hyperpay.lookup(payment.providerId, payment.reference);

// 4. HyperPay's webhook, with the raw body. Encrypted with your key: one that does not open is
// not from HyperPay.
const event = hyperpay.verifyWebhook(req.rawBody, req.headers);
if (!event) throw new UnauthorizedException();

// 3 and 4 alike: act once per event.eventId, and only on the amount the payment was for.
if (event.outcome === 'succeeded' && amountMatches(event, payment)) {
  await payments.markPaid(payment.id, event.eventId, event.reference); // keep the new reference
}

// 5. A refund, whole or part, with your own id for it.
await hyperpay.refund({ reference: payment.reference, amount: 5_000, refundReference: `RF-${id}` });
```

`outcome` is `succeeded`, `failed`, `pending` (ask again later) or `ignored` (a refund notice or a
test ping: answer 200, do nothing). Every failure is a `PaymentError` with a `code` from
`PAYMENT_ERROR_CODES`; add them to your error codes. `retriable` is true only when no answer came.
A refund that ends in `REFUND_OUTCOME_UNKNOWN` may have been made: HyperPay has no idempotency
key, so check its dashboard before sending it again. A token HyperPay refuses is
`PAYMENT_NOT_CONFIGURED`, never a declined payment.

On the test server the rules are HyperPay's: `testMode=EXTERNAL`, a 3-D Secure 2 flag, and whole
riyals (its simulator declines a fraction), so the amounts it reports are not checked.

`PaymentProvider` is the port: build the provider per request from your settings, so a key
changed there takes effect at once. `toDecimalAmount` / `fromDecimalAmount` convert minor units in
each currency's scale (SAR 2 digits, KWD 3) on the digits, never through a float.

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
