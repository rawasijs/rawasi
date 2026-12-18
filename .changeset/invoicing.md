---
'create-rawasi': minor
'@rawasi/make': minor
---

Tax invoices and ZATCA, a feature of the starter (`invoicing`, in the wizard or `pnpm rawasi add
invoicing`): drafts written freely, then issued with the next number of their year (`INV-2027-000001`,
gapless, inside the seller's lock), ZATCA's totals and the QR; credit notes on an issued invoice,
never past its total; standard or simplified by the buyer. The seller's legal details and its unit
with ZATCA (configured, connected with the OTP, tested on the sandbox then simulation, renewed) are
on one settings screen; once connected on production, every document is signed as it is issued and
the `zatca-submit` job clears or reports it. Each organization its own invoices, unit and series
(`invoicing-invoices:view|create|update|delete|issue`, `invoicing-settings:view|update`).
`ZATCA_SANDBOX=1` runs its e2e test against ZATCA's developer portal.
