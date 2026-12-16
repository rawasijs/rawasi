---
'@rawasi/payments': minor
---

**`@rawasi/payments`: the Saudi gateways.** Seven drivers join HyperPay behind the same
`PaymentProvider` port, each built from the gateway's official documentation:

- `Moyasar`: hosted checkouts (mada, Visa, Mastercard, Apple Pay, Samsung Pay, STC Pay).
- `Tap`: charges on Tap's page; webhooks checked by their `hashstring`.
- `PayTabs`: the hosted payment page in each region; callbacks checked by their signature, and
  `payTabsReturnSignature` for the payer's return, pinned to PayTabs' own example.
- `Geidea`: the hosted checkout, with signed sessions and refunds.
- `Aps` (Amazon Payment Services, PayFort): a signed form for the payer's browser, check status,
  refunds, and `apsSignature`.
- `Tabby` and `Tamara`: buy now, pay later. `lookup` takes what the payer approved (Tabby:
  captured; Tamara: authorised).

The port grows to carry what these gateways need:

- A payment takes `returnUrl`, `cancelUrl`, `webhookUrl`, `description`, `locale`, the payer's
  `phone`, `shipping`, `items`, `vatAmount`, `shippingAmount` and `history`.
- A session gives `redirectUrl`, or a `form` to post (APS).
- New error codes: `PAYMENT_DETAILS_MISSING` names what a gateway needs that the payment lacks;
  `PAYMENT_DECLINED` is a payer the gateway will not take before its page (Tabby).

Breaking, as a 0.x minor may be (no project takes payments through this package yet):

- `verifyWebhook` now returns a promise. Where a gateway's webhook does not vouch for its own
  content (Moyasar, Tabby, Tamara, Geidea), the gateway is asked, and its answer is the event.
- `BillingAddress` is now `PaymentAddress`.
- Merge an event's `reference` into the one you keep, instead of replacing it.

Moyasar may hold a new webhook until its one-time verification code comes back; `verifyWebhook`
sends the code back as it arrives (the secret token checked first) and keeps it out of the log.

What is sent to Tabby, Tamara, Tap and Geidea is checked against the API schemas they publish
(`pnpm --filter @rawasi/payments schema-check`, after a build).
