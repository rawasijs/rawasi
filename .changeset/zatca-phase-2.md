---
'@rawasi/zatca': minor
---

**New package, `@rawasi/zatca`:** ZATCA e-invoicing phase 2 (Fatoora), taken from a store where it
runs. The whole path passed against ZATCA's developer portal. It covers:

- **`ZatcaUnit`, one solution unit per taxpayer:**
  - `configure` the environment and the unit's details. A change disconnects.
  - `connect` with the OTP: a key and CSR, the compliance CSID, the six sample documents (invoice,
    credit note and debit note, standard and simplified), then the production CSID.
  - `test` the connection.
  - `renew` before the certificate lapses.
  - The environments open in order, sandbox → simulation → production, each by a passed test on
    this code and these legal details.
  - Samples never go to production.
  - Secrets are sealed, and only a unit on production signs real documents.
- **Documents:** UBL 2.1 invoices and credit and debit notes, signed (XAdES) with the nine-tag QR.
  The invoice hashes are pinned to ZATCA's SDK.
- **Helpers:** `nextInChain` for the counter and the previous-invoice hash, and `zatcaTotals`.
- **Sending:** `submitDocument` clears or reports, and reports when clearance is switched off.
  `ZATCA_SUBMIT_RETRY` gives the job's retries.
- **The `ZatcaUnitStore` port:** its `zatca_units` table and repository are in both templates.

Standard-rated lines only for now. Zero-rated, exempt and out-of-scope lines are refused with
`ZATCA_DOCUMENT_INVALID`.
