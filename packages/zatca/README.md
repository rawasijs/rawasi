# @rawasi/zatca

ZATCA e-invoicing phase 2 (Fatoora) built into the taxpayer's own system:

- **Onboarding:** one solution unit (EGS) per taxpayer, onboarded with the OTP from the Fatoora
  portal.
- **Documents:** UBL 2.1 invoices, credit notes and debit notes, signed (XAdES) with the nine-tag
  QR.
- **Sending:** standard documents are cleared and simplified ones reported.
- **Environments:** sandbox, simulation and production.

Checked against ZATCA's SDK (the invoice hashes are pinned to it) and its developer portal.

```bash
pnpm add @rawasi/zatca
```

**1. Connect a unit**, from a settings screen:

```ts
import { SANDBOX_OTP, ZatcaUnit } from '@rawasi/zatca';

const unit = new ZatcaUnit({
  id: account.id, // one unit per taxpayer ('default' in a single-tenant project)
  store: new PrismaZatcaUnitStore(prisma), // its table is in templates/prisma and templates/typeorm
  secrets: secretBox, // SecretBox from @rawasi/server: the key and secrets are kept sealed
});
const seller = { name, vatNumber, crNumber, address: nationalAddress(legal.address) };

await unit.configure(
  { environment: 'sandbox', unit: { organizationUnit, commonName, serial, location, industry } },
  seller,
);
await unit.connect(otp, seller); // the developer portal takes SANDBOX_OTP
await unit.test(seller); // the six samples cleared and reported
const state = await unit.state(seller); // connected, live, certificateDaysLeft, runs, allowedEnvironments, sellerGaps
await unit.renew(otp, seller); // before the certificate lapses (warn from 30 days)
```

What `connect` does: it makes a key, then its CSR, then gets the compliance CSID. It then sends
six sample documents: an invoice, a credit note and a debit note, each in standard and simplified
form. Last, it gets the production CSID.

The environments open in order: a passed `test` on the sandbox opens simulation, and a passed one
on simulation opens production. A pass counts only for this code and these legal details. Samples
are never sent to production.

**2. Issue a document**, in the transaction that numbers it:

```ts
if (await unit.isLive()) {
  const { counter, previousHash } = nextInChain(lastSigned); // { counter, invoiceHash } of the unit's last document, read here
  const lines = invoice.lines.map((l) => ({
    name: l.name,
    quantity: l.quantity,
    net: l.net,
    vatRate: 15,
  }));
  const { vatTotal, grandTotal } = zatcaTotals(lines);
  const clock = riyadhClock(issuedAt);
  const type = documentTypeFor(buyer); // STANDARD for a business with a VAT number and a full address
  const doc: ZatcaDocument = {
    kind: 'INVOICE', // or CREDIT_NOTE / DEBIT_NOTE with `corrects: { number, reason }`
    type,
    number: invoice.number,
    uuid: randomUUID(),
    counter,
    previousHash,
    issueDate: clock.date,
    issueTime: clock.time,
    currency: 'SAR',
    seller,
    buyer: type === 'STANDARD' ? buyer : null,
    corrects: null,
    paymentMeans: ZATCA_PAYMENT_MEANS.bankCard,
    lines,
    vatTotal,
    grandTotal,
  };
  const { xml, invoiceHash, qr } = await unit.sign(doc); // keep all three with the invoice
}
```

**3. Send it** from a job after the commit, never inside the request:

```ts
export const ZATCA_SUBMIT = defineJob<{ invoiceId: string }>('zatca-submit', ZATCA_SUBMIT_RETRY);

const sent = await unit.submit({
  type: invoice.zatcaType,
  submission: submissionOf({ xml, invoiceHash }, uuid),
});
```

What comes back:

- **`CLEARED`:** keep `sent.clearedXml` and `sent.qr`, ZATCA's own copies.
- **`REPORTED`:** the document is accepted as you sent it.
- **`REJECTED`:** keep `sent.result.errors`. Fix the data, then issue a correction: an issued
  document is never edited.
- **A thrown `FatooraError`:** ZATCA gave no answer; the job tries again.

A simplified document can be handed over at once, since its stamp and QR are valid offline. A
standard one is handed over only after it is cleared.

**Errors.** Every refusal is a `ZatcaError` with a code from `ZATCA_ERROR_CODES` (for example
`ZATCA_TEST_FIRST`, `ZATCA_COMPLIANCE_FAILED` or `ZATCA_NOT_LIVE`) and details in `meta`. Add these
codes to the project's own.

**VAT categories.** The document builder writes standard-rated lines only (15%, one rate). It
refuses zero-rated, exempt and out-of-scope lines with `ZATCA_DOCUMENT_INVALID` rather than sign
them wrong.

**Checking the whole path against ZATCA:**

```bash
pnpm --filter @rawasi/zatca build && pnpm --filter @rawasi/zatca sandbox-check
```

This connects a unit on the developer portal, using ZATCA's own sample taxpayer, then clears and
reports the six samples. Run it before releasing any change to how documents are built or signed,
and bump `ZATCA_IMPLEMENTATION_VERSION` with that change.

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
