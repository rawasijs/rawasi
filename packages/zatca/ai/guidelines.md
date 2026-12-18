ZATCA e-invoicing phase 2.

- One `ZatcaUnit` per seller (`id`, a `ZatcaUnitStore` the project implements, `SecretBox` for its
  key): `configure` → `connect(otp)` → `test` on the sandbox, then simulation, then production
  (each opened by a passed test on this code and these legal details) → `renew` before the
  certificate lapses.
- Real documents are signed only on production (`ZATCA_NOT_LIVE` otherwise), **in the transaction
  that issues them**, with `nextInChain(last)` read there: the counter and previous hash must never
  be shared by two documents. Keep `xml`, `invoiceHash` and `qr` with the document.
- Send from a job after the commit (`ZATCA_SUBMIT_RETRY`): `CLEARED` (keep ZATCA's XML and QR),
  `REPORTED`, or `REJECTED` (keep the errors; an issued document is never edited: correct it with a
  credit note). A thrown `FatooraError` means no answer: retry.
- Totals with `zatcaTotals(lines)` (VAT on the standard-rated lines' sum, half up) and print the same
  figures. Untaxed lines (`Z`, `E`, `O`) need one reason per category from `ZATCA_EXEMPTION_REASONS`.
- Every refusal is a `ZatcaError` with a code from `ZATCA_ERROR_CODES`; add them to the project's.
