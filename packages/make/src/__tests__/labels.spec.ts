import { describe, expect, it } from 'vitest';
import { parseFields } from '../fields';
import { sheetLabels, withSheetLabels } from '../labels';
import { names, parseLabels } from '../index';
import { sheetFile } from '../render';

const fields = parseFields('number:string status:enum:draft|sent').map((f) => ({
  ...f,
  ...(f.type === 'enum' ? { enumName: 'InvoiceStatus', enumConst: 'INVOICE_STATUS_VALUES' } : {}),
}));
const KEYS = ['number', 'status', 'status.draft', 'status.sent', 'missing'];

describe('the labels of a module’s files', () => {
  it('writes the Arabic ones given, English standing in for the rest', () => {
    const sheet = sheetFile(
      names('invoices'),
      fields,
      [],
      parseLabels("number=رقم الفاتورة, status.draft=مسودة 'أولى'"),
    );
    expect(sheet).toContain("label: { ar: 'رقم الفاتورة', en: 'Number' }");
    expect(sheet).toContain("{ value: 'draft', label: { ar: 'مسودة \\'أولى\\'', en: 'Draft' } }");
    expect(sheet).toContain("{ value: 'sent', label: { ar: 'Sent', en: 'Sent' } }");
    expect(sheet).toContain("enumType: 'InvoiceStatus'");
    // Read back: only those written.
    expect([...sheetLabels(sheet, KEYS)]).toEqual([
      ['number', 'رقم الفاتورة'],
      ['status.draft', "مسودة 'أولى'"],
    ]);
  });

  it('changes a field’s or a value’s, however Prettier laid the lines out, and nothing else', () => {
    const sheet = sheetFile(names('invoices'), fields).replace(
      "label: { ar: 'Status', en: 'Status' }",
      "label: {\n        ar: 'Status',\n        en: 'Status',\n      }",
    );
    const out = withSheetLabels(
      sheet,
      new Map([
        ['status', 'الحالة'],
        ['status.sent', 'مرسلة'],
        ['missing', 'لا شيء'],
        ['number.sent', 'ليست له'],
      ]),
    );
    expect([...sheetLabels(out, KEYS)]).toEqual([
      ['status', 'الحالة'],
      ['status.sent', 'مرسلة'],
    ]);
    expect(out).not.toContain('لا شيء');
    expect(out).not.toContain('ليست له');
  });
});
