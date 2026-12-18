import { PdfRenderer } from '@rawasi/pdf';
import { afterAll, describe, expect, it } from 'vitest';
import {
  buildInvoice,
  InvoiceError,
  nextInvoiceNumber,
  renderInvoiceHtml,
  renderInvoicePdf,
  type InvoiceInput,
} from '../index';

const issuedAt = new Date('2026-12-31T21:30:00Z'); // 1 January 2027 in Riyadh

const input = (over: Partial<InvoiceInput> = {}): InvoiceInput => ({
  kind: 'simplified',
  number: 'INV-2027-000001',
  issuedAt,
  seller: {
    name: 'مؤسسة النسور',
    nameEn: 'Acme Est.',
    vatNumber: '300000000000003',
    crNumber: '1010000000',
  },
  lines: [
    { description: 'تأجير سيارة', descriptionEn: 'Car rental', quantity: 2, unitPrice: 11_500 },
    { description: 'تأمين', quantity: 1, unitPrice: 5_000, taxRateBps: 0 },
  ],
  priceMode: 'inclusive',
  ...over,
});

describe('buildInvoice', () => {
  it('computes totals per line and the QR payload', () => {
    const doc = buildInvoice(input());
    expect(doc.totals).toMatchObject({ total: 28_000, vatTotal: 3_000, subtotal: 25_000 });
    expect(doc.totals.vatBreakdown).toEqual([
      { taxRateBps: 1500, taxable: 20_000, vat: 3_000 },
      { taxRateBps: 0, taxable: 5_000, vat: 0 },
    ]);
    const tlv = Buffer.from(doc.qr, 'base64').toString('utf8');
    expect(tlv).toContain('مؤسسة النسور');
    expect(tlv).toContain('280.00');
    expect(tlv).toContain('30.00');
  });

  it('refuses an invoice it could not issue', () => {
    expect(() => buildInvoice(input({ lines: [] }))).toThrow(InvoiceError);
    expect(() => buildInvoice(input({ number: ' ' }))).toThrow(InvoiceError);
    expect(() =>
      buildInvoice(input({ lines: [{ description: '', quantity: 1, unitPrice: 1 }] })),
    ).toThrow(InvoiceError);
    expect(() => buildInvoice(input({ kind: 'standard' }))).toThrow(/buyer/);
    expect(() => buildInvoice(input({ issuedAt: new Date('x') }))).toThrow(InvoiceError);
    expect(() => buildInvoice(input({ seller: { name: 'x', vatNumber: '123' } }))).toThrow(
      /VAT number/,
    );
  });

  it('accepts a standard invoice with a buyer and an invoice discount', () => {
    const doc = buildInvoice(
      input({
        kind: 'standard',
        buyer: { name: 'شركة الأفق', vatNumber: '311111111111113' },
        invoiceDiscount: { type: 'amount', amount: 1_000 },
      }),
    );
    expect(doc.totals.total).toBe(27_000);
    expect(doc.totals.discountTotal).toBe(1_000);
  });
});

describe('nextInvoiceNumber', () => {
  it('numbers per prefix and business year', async () => {
    const calls: string[][] = [];
    const sequences = {
      next: (name: string, period: string) => {
        calls.push([name, period]);
        return Promise.resolve(42);
      },
    };
    expect(await nextInvoiceNumber(sequences, issuedAt)).toBe('INV-2027-000042');
    expect(await nextInvoiceNumber(sequences, issuedAt, 'CN')).toBe('CN-2027-000042');
    expect(calls).toEqual([
      ['INV', '2027'],
      ['CN', '2027'],
    ]);
  });
});

describe('renderInvoiceHtml', () => {
  it('prints both languages, the totals and the QR', async () => {
    const out = await renderInvoiceHtml(buildInvoice(input()));
    expect(out).toContain('dir="rtl"');
    expect(out).toContain('فاتورة ضريبية مبسطة');
    expect(out).toContain('Simplified Tax Invoice');
    expect(out).toContain('Car rental');
    expect(out).toContain('280.00');
    expect(out).toContain('<svg');
    expect(out).toMatch(/1 يناير 2027/); // the Riyadh date, Latin digits
    expect(out).not.toMatch(/[٠-٩]/);
  });

  it('prints English only, left to right', async () => {
    const out = await renderInvoiceHtml(buildInvoice(input()), { language: 'en' });
    expect(out).toContain('dir="ltr"');
    expect(out).toContain('Acme Est.');
    expect(out).not.toContain('فاتورة ضريبية');
  });
  it('prints another document’s title in the same layout (a credit note)', async () => {
    const title = { ar: 'إشعار دائن', en: 'Credit Note' };
    const both = await renderInvoiceHtml(buildInvoice(input()), { title });
    expect(both).toContain('إشعار دائن<span class="en">Credit Note</span>');
    expect(both).not.toContain('فاتورة ضريبية مبسطة');
    const en = await renderInvoiceHtml(buildInvoice(input()), { language: 'en', title });
    expect(en).toContain('Credit Note');
    expect(en).not.toContain('إشعار دائن');
  });

  it('escapes every value', async () => {
    const out = await renderInvoiceHtml(
      buildInvoice(
        input({
          seller: { name: '<script>x</script>', vatNumber: '300000000000003' },
          notes: '<img src=x onerror=alert(1)>',
        }),
      ),
    );
    expect(out).not.toContain('<script>x');
    expect(out).not.toContain('<img src=x');
    expect(out).toContain('&lt;script&gt;');
  });

  it('accepts only a data-URL logo', async () => {
    const doc = buildInvoice(input());
    await expect(renderInvoiceHtml(doc, { logo: 'https://evil.test/x.png' })).rejects.toThrow(
      /data:image/,
    );
    expect(await renderInvoiceHtml(doc, { logo: 'data:image/png;base64,iVBORw0KGgo=' })).toContain(
      'src="data:image/png;base64,iVBORw0KGgo="',
    );
  });
});

describe('renderInvoicePdf', () => {
  const renderer = new PdfRenderer({
    executablePath: process.env.PDF_CHROMIUM_PATH ?? '/opt/pw-browsers/chromium',
    args: ['--no-sandbox'],
  });
  afterAll(() => renderer.close());

  it('renders a real PDF', async () => {
    const pdf = await renderInvoicePdf(buildInvoice(input()), renderer);
    expect(Buffer.from(pdf.subarray(0, 5)).toString()).toBe('%PDF-');
    expect(pdf.length).toBeGreaterThan(5_000);
  }, 60_000);
});
