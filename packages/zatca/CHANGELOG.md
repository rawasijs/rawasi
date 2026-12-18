# @rawasi/zatca

## 0.25.0

### Patch Changes

- @rawasi/shared@0.25.0

## 0.24.0

### Patch Changes

- @rawasi/shared@0.24.0

## 0.23.0

### Patch Changes

- @rawasi/shared@0.23.0

## 0.22.0

### Patch Changes

- @rawasi/shared@0.22.0

## 0.21.0

### Patch Changes

- @rawasi/shared@0.21.0

## 0.20.0

### Patch Changes

- @rawasi/shared@0.20.0

## 0.19.0

### Patch Changes

- Updated dependencies [b5ebdd1]
- Updated dependencies [2d5849a]
  - @rawasi/shared@0.19.0

## 0.18.0

### Minor Changes

- 9ee4c40: **New package, `@rawasi/zatca`:** ZATCA e-invoicing phase 2 (Fatoora), taken from a store where it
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
- b376325: **`@rawasi/zatca`: VAT categories.** A line may now be zero rated (`Z`), exempt (`E`) or out of
  scope (`O`) as well as standard rated (`S`):
  
  - Each untaxed category on a document carries one reason: ZATCA's code from
    `ZATCA_EXEMPTION_REASONS`, with its text filled in. `VATEX-SA-OOS` takes free text.
  - Each category gets its own tax subtotal, and `zatcaTotals` charges VAT on the standard-rated
    lines only.
  - A buyer may carry `identification` (`NAT`, `IQA`, `TIN`, `CRN`, `PAS`). Education and healthcare
    to a citizen need the national ID (ZATCA's rule BR-KSA-49).
  - Refused before signing: a code outside ZATCA's list (which ZATCA only warns about), a reason for
    the wrong category, a missing reason, and a rate that does not fit its category.
  
  All tried on ZATCA's developer portal with no error and no warning:
  
  - A simplified document with all four categories was reported.
  - An exempt residential rent invoice and its credit note were cleared.
  - An education invoice to a citizen was reported.
  
  Their hashes are pinned in the tests, and `sandbox-check` now sends them too. Standard-rated
  documents are written exactly as before.

### Patch Changes

- @rawasi/shared@0.18.0
