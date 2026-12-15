# @rawasi/payments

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
