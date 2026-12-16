# @rawasi/payments

## 0.18.0

### Minor Changes

- e4d3c4a: **`@rawasi/payments`: the Saudi gateways.** Seven drivers join HyperPay behind the same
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

### Patch Changes

- @rawasi/shared@0.18.0

## 0.17.0

### Minor Changes

- 361dcb6: **New package, `@rawasi/payments`:** payment gateways behind one `PaymentProvider` port, in halalas.
  Each gateway can create a checkout, `lookup` what became of a payment, make refunds and verify its
  webhooks. `amountMatches` checks that a payment was for the amount asked. HyperPay comes first,
  taken from a store where it runs:
  
  - mada, Visa and Mastercard, each with its own entity.
  - The card form is drawn on the project's own page (with its integrity hash).
  - Webhooks are encrypted with AES-256-GCM and believed only with the whole 16-byte tag.
  - The test server's rules are built in.
  - A token HyperPay refuses is `PAYMENT_NOT_CONFIGURED`, never a declined payment.
  - A refund that gets no answer is `REFUND_OUTCOME_UNKNOWN` and is never marked retriable: HyperPay
    has no idempotency key.
  
  **`@rawasi/notify`:** `FourJawalySms`, SMS through 4Jawaly:
  
  - The key pair goes in a Basic header.
  - Refused numbers are read from `error_numbers`, in 4Jawaly's own words.
  - `checkSender()` tests the connection for a settings page. It checks the keys and the sender name
    and sends nothing.

### Patch Changes

- @rawasi/shared@0.17.0
