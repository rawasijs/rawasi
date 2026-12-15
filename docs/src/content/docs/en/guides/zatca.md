---
title: E-invoicing (ZATCA phase 2)
description: Connect your system to Fatoora, sign invoices, credit and debit notes, clear and report them, from the sandbox to production.
---

`@rawasi/zatca` connects the taxpayer's own system to ZATCA's Fatoora platform for phase 2. The
system itself:

- makes the keys and the certificate signing request (CSR);
- signs every document as UBL 2.1, with the nine-tag QR;
- sends each one to ZATCA: a standard invoice (to a business with a VAT number) is cleared before
  it is handed over, and a simplified one is reported within 24 hours.

The whole path is proven against ZATCA's developer portal (the sandbox), and the invoice hashes are
pinned to ZATCA's official SDK.

## 1. The unit

Each taxpayer has one solution unit (EGS); a multi-tenant project gives each account its own. Its
table, `zatca_units`, is ready in the Prisma and TypeORM templates, and its key and secrets are kept
sealed with `SecretBox`:

```ts
const unit = new ZatcaUnit({
  id: account.id,
  store: new PrismaZatcaUnitStore(prisma),
  secrets: secretBox,
});
```

A settings screen needs these steps:

1. **The unit's details and environment:** `unit.configure({ environment, unit }, seller)`.
   Changing either disconnects, because the certificate was issued for that unit, there.
2. **Connect:** `unit.connect(otp, seller)`. The OTP comes from the taxpayer's Fatoora portal; the
   developer portal takes `SANDBOX_OTP` (`123345`). It makes a key and its CSR and gets the
   compliance CSID. It then sends six sample documents: an invoice, a credit note and a debit note,
   each in standard and simplified form. Last, it gets the production CSID.
3. **Test the connection:** `unit.test(seller)` sends the same six samples to be cleared and
   reported. The environments open in order: a pass on the sandbox opens simulation, and a pass on
   simulation opens production. A pass counts only for this code and these legal details. Samples
   are never sent to production.
4. **Renew:** `unit.renew(otp, seller)` before the certificate lapses. `unit.state(seller)` says
   how many days are left (`certificateDaysLeft`): warn from 30.

`unit.state(seller)` gives the screen everything it shows: whether the unit is connected, whether
it is live, what the legal details miss (`sellerGaps`), each test run, and the environments that
may be chosen.

## 2. Issue a document

A document is signed in the transaction that numbers it, and only by a unit connected on
production:

```ts
if (await unit.isLive()) {
  const { counter, previousHash } = nextInChain(lastSigned); // the unit's last document, read here
  const stamped = await unit.sign(doc); // xml, invoiceHash and qr: keep them with the invoice
}
```

- **Document type:** `documentTypeFor(buyer)` picks it. A business with a VAT number and a full
  national address gets a standard document; anyone else a simplified one.
- **Totals:** take them from `zatcaTotals(lines)`, the figures ZATCA checks, and print the same on
  the invoice.
- **Credit and debit notes:** they carry `corrects: { number, reason }`, the invoice they correct
  and why.

## 3. Send it

Documents are sent from a background job after the commit, never inside the request:

```ts
const ZATCA_SUBMIT = defineJob<{ invoiceId: string }>('zatca-submit', ZATCA_SUBMIT_RETRY);
const sent = await unit.submit({ type, submission: submissionOf({ xml, invoiceHash }, uuid) });
```

- **`CLEARED`:** keep ZATCA's copy and its QR (`sent.clearedXml`, `sent.qr`): that is what the
  buyer gets.
- **`REPORTED`:** the document is accepted as you sent it.
- **`REJECTED`:** keep the errors. An issued document is never edited: fix the data, then issue the
  correction.
- **No answer:** the job tries again, 12 times over a day.

## VAT categories

A line is standard rated (`S`, 15%) unless it says otherwise. The other categories carry a rate
of 0:

- `Z`: zero rated.
- `E`: exempt.
- `O`: out of scope.

Each untaxed category on a document needs one reason: ZATCA's code from `ZATCA_EXEMPTION_REASONS`,
whose text is filled in. A residential lease, which is exempt:

```ts
const lines = [
  { name: 'Residential rent', quantity: 1, net: 300_000, vatRate: 0, vatCategory: 'E' },
];
const { vatTotal, grandTotal } = zatcaTotals(lines); // VAT only on standard-rated lines
const doc = { ...rest, lines, exemptions: { E: { code: 'VATEX-SA-30' } }, vatTotal, grandTotal };
```

- **`VATEX-SA-OOS` (out of scope):** its reason is text you write.
- **Private education and healthcare to a citizen (`VATEX-SA-EDU`, `VATEX-SA-HEA`):** they need
  the buyer's national ID, `buyer.identification: { scheme: 'NAT', id }`. ZATCA refuses them
  without it (rule BR-KSA-49).
- **One reason per category:** a document's exempt lines share one reason, so lines with two
  different reasons go on two documents.

The package refuses, with `ZATCA_DOCUMENT_INVALID`, a code outside ZATCA's list, a rate that does
not fit its category, and a missing reason. ZATCA itself only warns about an unknown code.

Every category was tried on ZATCA's developer portal:

- **A simplified document** with all four categories was reported.
- **A standard residential rent invoice** and its credit note were cleared.
- **An education invoice to a citizen** was reported.

All of them with no error and no warning.
