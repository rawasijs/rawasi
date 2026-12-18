---
'@rawasi/notify': minor
'@rawasi/invoicing': minor
'@rawasi/pdf': patch
'create-rawasi': minor
'@rawasi/make': patch
---

Tax invoices as PDF, and by email:

- `@rawasi/notify`: `attachments` on `notify` (email only), sent by Resend and SMTP.
- `@rawasi/invoicing`: `title` prints another document (a credit note) in the invoice's layout.
- `@rawasi/invoicing` and `@rawasi/pdf` ship their AI guidelines.

The starter:

- `GET /invoicing/invoices/:id/pdf` (Arabic and English, the figures it was issued with). It needs
  Chromium, `PDF_CHROMIUM_PATH`, which the API's image now carries with an Arabic font.
- The `send-tax-invoice` job emails a document with its PDF. It goes at once to the buyer's email
  on the invoice, or to any address with `POST /:id/send`. A standard invoice goes only once ZATCA
  has cleared it.
- The web app downloads the PDF and sends the invoice.
