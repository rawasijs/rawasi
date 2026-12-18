---
name: rawasi-invoicing
description: Work on this project's tax invoices, credit notes and ZATCA e-invoicing (modules/invoicing). Use when issuing invoices from another feature, changing how invoices are built, or touching the ZATCA connection.
---

# Tax invoices and ZATCA in this project

- Invoices live in `apps/api/src/modules/invoicing` (`/invoicing/invoices`): a draft changes
  freely; `issue` numbers it (gapless, inside the seller's lock), fixes its totals and QR and, once
  the seller's unit is live on production, signs it in that transaction. The `zatca-submit` job
  clears or reports it after the commit.
- **An issued document never changes.** Correct it with a credit note
  (`POST /invoicing/invoices/:id/credit-notes`), never past its total.
- To invoice from another module (a booking paid): import `InvoicingModule`, inject
  `@Inject(TAX_INVOICES_SERVICE) invoices: ITaxInvoicesService`, then `create` a draft and `issue`
  it, never by writing the tables.
- Totals follow ZATCA's rules (`zatcaTotals`): print the same figures. Untaxed lines need a reason
  from `ZATCA_EXEMPTION_REASONS`.
- After changing how documents are built or signed, run the e2e test against ZATCA's developer
  portal: `ZATCA_SANDBOX=1 pnpm --filter <project>/api test:e2e`.
