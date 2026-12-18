# @rawasi/invoicing

Saudi tax invoices: numbering, totals, ZATCA QR, bilingual HTML and PDF.

```bash
pnpm add @rawasi/invoicing
```

```ts
const number = await nextInvoiceNumber(sequences, now); // INV-2027-000001, inside the save transaction
const doc = buildInvoice({
  kind: 'simplified',
  number,
  issuedAt: now,
  seller,
  buyer,
  lines,
  priceMode: 'inclusive',
});
// store doc (totals + QR payload), then print it as often as needed:
const pdf = await renderInvoicePdf(doc, pdfRenderer, {
  language: 'both',
  logo: 'data:image/png;base64,…',
  // title: { ar: 'إشعار دائن', en: 'Credit Note' }, // another document, the same layout
});
```

Totals from `accounting` (VAT per line and per rate), the ZATCA phase-1 QR as an SVG, Arabic and
English on one page, every value escaped. Phase-2 signing belongs to the e-invoicing provider.

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
