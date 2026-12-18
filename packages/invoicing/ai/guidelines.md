Saudi tax invoices as documents: numbering, totals, the QR, printing.

- `nextInvoiceNumber(sequences, now)` inside the transaction that saves the invoice: a rollback gives
  the number back, so the series has no gaps.
- `buildInvoice(input)` checks the invoice and computes what it prints (totals per line and per VAT
  rate, the phase-1 QR); store the result and print it as often as needed.
- `renderInvoiceHtml(doc, { language, logo, title })` and `renderInvoicePdf(doc, pdf, …)`: Arabic and
  English on one page, every value escaped; `title` prints another document (a credit note) in the
  same layout. A logo is a `data:` URL: the PDF loads nothing from the network.
- With ZATCA phase 2, print the figures the document was signed with (`zatcaTotals`), never totals
  computed again in another way.
