Payment gateways behind one `PaymentProvider` port, in halalas.

- A payment page: `redirectUrl` (most), a signed `form` (APS), a `widget` (HyperPay). Never trust
  the return URL: confirm with `lookup` or the webhook.
- Webhooks: `await verifyWebhook(...)` (a signature, or confirmed by asking the gateway), then
  `amountMatches` against your own record; act on each payment once.
- Kept cards for renewals: `saveCard`, `chargeSavedCard` (merchant-initiated, a fresh
  `chargeReference` per charge), `deleteSavedCard`; `CHARGE_OUTCOME_UNKNOWN` means ask later, never
  charge again.
- Refunds: a refund with no answer is `REFUND_OUTCOME_UNKNOWN` unless the gateway dedupes it.
- Errors are `PaymentError` with `PAYMENT_ERROR_CODES` (`PAYMENT_DETAILS_MISSING`,
  `PAYMENT_DECLINED`).
