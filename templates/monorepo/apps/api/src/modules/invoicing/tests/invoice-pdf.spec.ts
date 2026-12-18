import { describe, expect, it } from 'vitest';
import type { InvoiceRow, SellerRow } from '../interfaces/invoicing.repository.interface';
import { CREDIT_NOTE_TITLE, invoiceDocumentOf, invoiceHtml, printedTotals } from '../invoice-pdf';

const seller: SellerRow = {
  id: 's1',
  legalName: 'شركة رواسي',
  nameEn: 'Rawasi Co',
  vatNumber: '300000000000003',
  crNumber: '1010010000',
  street: 'King Fahd',
  buildingNumber: '1234',
  additionalNumber: '5678',
  district: 'Olaya',
  city: 'Riyadh',
  postalCode: '12345',
  updatedAt: new Date(0),
};
const row = (over: Partial<InvoiceRow> = {}) =>
  ({
    id: 'i1',
    kind: 'invoice',
    status: 'issued',
    number: 'INV-2027-000001',
    type: 'simplified',
    buyer: { name: 'أحمد' },
    lines: [
      { name: 'أ', quantity: 1, unitPrice: 333, vatCategory: 'S', vatRate: 15, net: 333 },
      { name: 'ب', quantity: 1, unitPrice: 333, vatCategory: 'S', vatRate: 15, net: 333 },
      { name: 'إيجار', quantity: 1, unitPrice: 1000, vatCategory: 'E', vatRate: 0, net: 1000 },
    ],
    net: 1666,
    vatTotal: 100,
    grandTotal: 1766,
    issuedAt: new Date('2027-01-01T09:00:00Z'),
    createdAt: new Date('2027-01-01T08:00:00Z'),
    qr: 'AQ==',
    notes: null,
    corrects: null,
    correctionReason: null,
    ...over,
  }) as unknown as InvoiceRow;

describe('the invoice as printed', () => {
  it('prints the totals it was issued with, its lines’ VAT adding up to them exactly', () => {
    const totals = printedTotals(row());
    // 15% of each 333 is 49.95: the 100 halalas are shared, not each line rounded on its own.
    expect(totals.lines.map((l) => l.vat)).toEqual([50, 50, 0]);
    expect(totals).toMatchObject({ subtotal: 1666, vatTotal: 100, total: 1766 });
    expect(totals.vatBreakdown).toEqual([
      { taxRateBps: 1500, taxable: 666, vat: 100 },
      { taxRateBps: 0, taxable: 1000, vat: 0 },
    ]);
  });

  it('names the seller and buyer, and prints a credit note as one, with the invoice it corrects', async () => {
    const doc = invoiceDocumentOf(row(), seller);
    expect(doc).toMatchObject({
      kind: 'simplified',
      number: 'INV-2027-000001',
      seller: {
        name: 'شركة رواسي',
        vatNumber: '300000000000003',
        address: '1234، King Fahd، Olaya، Riyadh، 12345',
      },
      buyer: { name: 'أحمد' },
      priceMode: 'exclusive',
      qr: 'AQ==',
    });
    const note = await invoiceHtml(
      row({
        kind: 'credit-note',
        number: 'CRN-2027-000001',
        corrects: { id: 'i0', number: 'INV-2027-000009' },
        correctionReason: 'مرتجع',
      }),
      seller,
    );
    expect(note).toContain(CREDIT_NOTE_TITLE.ar);
    expect(note).toContain('INV-2027-000009: مرتجع');
  });
});
