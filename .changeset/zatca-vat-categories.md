---
'@rawasi/zatca': minor
---

**`@rawasi/zatca`: VAT categories.** A line may now be zero rated (`Z`), exempt (`E`) or out of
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
