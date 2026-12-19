import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import ExcelJS from 'exceljs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  cellText,
  fieldText,
  isRecordId,
  matchColumns,
  readCell,
  sheetChunks,
  type SheetField,
  type SheetFieldKind,
  type SheetFormat,
} from '../fields';
import { cellProblemText, problemOfRule } from '../problems';
import { readSheet, type SheetCell } from '../read';
import { templateChunks } from '../template';
import { columnLetters, workbookChunks } from '../xlsx-write';
import { ZipFile } from '../zip';

const field = (kind: SheetFieldKind, more: Partial<SheetField> = {}): SheetField => ({
  name: kind,
  kind,
  label: { ar: kind, en: kind },
  ...more,
});
const read = (kind: SheetFieldKind, cell: SheetCell, more: Partial<SheetField> = {}) => {
  const r = readCell(field(kind, more), cell);
  return r.ok ? r.value : r.problem;
};

let dir: string;
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'fields-'));
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));
async function save(name: string, chunks: AsyncIterable<string | Uint8Array>) {
  const all: Buffer[] = [];
  for await (const c of chunks) all.push(Buffer.from(c));
  const path = join(dir, name);
  writeFileSync(path, Buffer.concat(all));
  return path;
}

describe('readCell', () => {
  it('cleans text, and takes off the mark a CSV export put before a formula', () => {
    expect(read('string', ' سارة\u200f ')).toBe('سارة');
    expect(read('string', "'=1+1")).toBe('=1+1');
    expect(read('string', "'quoted'")).toBe("'quoted'");
    expect(read('string', 12)).toBe('12');
    expect(read('string', 'a\u0000b\ud800')).toBe('ab\ufffd');
    expect(cellText(new Date('2026-01-15T00:00:00Z'))).toBe('2026-01-15');
    expect(cellText(new Date('2026-01-15T09:30:00Z'))).toBe('2026-01-15 09:30');
  });

  it('an empty cell is null, or a problem when the field is required; a required yes/no is no', () => {
    expect(read('string', null)).toBeNull();
    expect(read('string', ' \u200f', { required: true })).toBe('REQUIRED');
    expect(read('boolean', null, { required: true })).toBe(false);
    expect(read('boolean', null)).toBeNull();
  });

  it('reads whole numbers, in any digits, within what the database keeps', () => {
    expect(read('int', '١٬٢٣٤')).toBe(1234);
    expect(read('int', '3.00')).toBe(3);
    expect(read('int', -7)).toBe(-7);
    expect(read('int', 3.5)).toBe('NOT_A_NUMBER');
    expect(read('int', 'ثلاثة')).toBe('NOT_A_NUMBER');
    expect(read('int', 3_000_000_000)).toBe('TOO_LARGE');
  });

  it('reads riyals as halalas', () => {
    expect(read('money', 149.5)).toBe(14950);
    expect(read('money', 149.50000000000003)).toBe(14950);
    expect(read('money', 1.005)).toBe('NOT_AN_AMOUNT');
    expect(read('money', '١٢٬٥٠٠٫٧٥ ر.س')).toBe(1250075);
    expect(read('money', 'SAR 1,250')).toBe(125000);
    expect(read('money', '-5')).toBe(-500);
    expect(read('money', 'مجاني')).toBe('NOT_AN_AMOUNT');
  });

  it('reads yes and no in both languages', () => {
    for (const yes of ['نعم', 'نَعَم', 'Yes', 'TRUE', '1', 1, true])
      expect(read('boolean', yes)).toBe(true);
    for (const no of ['لا', 'no', 'خطأ', 0, false]) expect(read('boolean', no)).toBe(false);
    expect(read('boolean', 'ربما')).toBe('NOT_YES_OR_NO');
  });

  it('reads days the ways they are written here, the day before the month', () => {
    for (const d of [
      '2026-01-05',
      '2026/1/5',
      '5/1/2026',
      '05-01-2026',
      '٥/١/٢٠٢٦',
      '5.1.2026',
      46_027,
    ])
      expect(read('date', d)).toBe('2026-01-05');
    expect(read('date', new Date('2026-01-05T00:00:00Z'))).toBe('2026-01-05');
    expect(read('date', '2026-01-05 00:00:00')).toBe('2026-01-05');
    // 22:00 UTC is the next day in Riyadh.
    expect(read('date', '2026-01-04T22:00:00.000Z')).toBe('2026-01-05');
    expect(read('date', '1/13/2026')).toBe('NOT_A_DATE');
    expect(read('date', '2026-02-30')).toBe('NOT_A_DATE');
    expect(read('date', '15/06/1447')).toBe('HIJRI_DATE');
    expect(read('date', 12)).toBe('NOT_A_DATE');
  });

  it('reads times as Riyadh’s', () => {
    expect(read('datetime', new Date('2026-01-15T09:30:00Z'))).toBe('2026-01-15T06:30:00.000Z');
    expect(read('datetime', '15/1/2026 9:30')).toBe('2026-01-15T06:30:00.000Z');
    expect(read('datetime', '2026-01-15')).toBe('2026-01-14T21:00:00.000Z');
    expect(read('datetime', '2026-01-15T06:30:00Z')).toBe('2026-01-15T06:30:00.000Z');
    expect(read('datetime', '2026-01-15 25:00')).toBe('NOT_A_DATE');
  });

  it('reads mobiles (Excel drops their zero), ids, a fixed list by its labels, and a ref’s name', () => {
    expect(read('mobile', 551234567)).toBe('+966551234567');
    expect(read('mobile', '0112345678')).toBe('NOT_A_MOBILE');
    expect(read('uuid', '7D2C1A40-3E8B-4F6A-9C1D-2B5E8F0A1C33')).toBe(
      '7d2c1a40-3e8b-4f6a-9c1d-2b5e8f0a1c33',
    );
    expect(read('uuid', '12')).toBe('NOT_AN_ID');
    const values = [
      { value: 'on_hold', label: { ar: 'مُعلّقة', en: 'On hold' } },
      { value: 'paid', label: { ar: 'مدفوعة', en: 'Paid' } },
    ];
    for (const v of ['on_hold', 'معلقه', 'ON HOLD'])
      expect(read('enum', v, { values })).toBe('on_hold');
    expect(read('enum', 'ملغاة', { values })).toBe('NOT_ONE_OF');
    expect(cellProblemText('NOT_ONE_OF', 'ar', { values })).toBe('القيم المقبولة: مُعلّقة، مدفوعة');
    expect(read('ref', ' شركة  النور ')).toBe('شركة  النور');
    expect(isRecordId('7d2c1a40-3e8b-4f6a-9c1d-2b5e8f0a1c33')).toBe(true);
    expect(isRecordId('شركة النور')).toBe(false);
  });
});

describe('fieldText', () => {
  it('writes a value as a person reads it', () => {
    expect(fieldText(field('money'), 14950, 'ar')).toBe('149.50');
    expect(fieldText(field('boolean'), false, 'ar')).toBe('لا');
    expect(fieldText(field('datetime'), '2026-01-15T06:30:00.000Z', 'ar')).toBe('2026-01-15 09:30');
    expect(fieldText(field('string'), null, 'ar')).toBe('');
  });
});

describe('problems', () => {
  it('names the validation rules, and anything else', () => {
    expect(problemOfRule('maxLength')).toBe('TOO_LONG');
    expect(problemOfRule('somethingOfTheProject')).toBe('INVALID');
    expect(cellProblemText('REQUIRED', 'en')).toBe('Required');
  });
});

const FIELDS: SheetField[] = [
  { name: 'number', kind: 'string', label: { ar: 'رقم الفاتورة', en: 'Number' }, required: true },
  { name: 'amount', kind: 'money', label: { ar: 'المبلغ', en: 'Amount' }, required: true },
  { name: 'dueDate', kind: 'date', label: { ar: 'تاريخ الاستحقاق', en: 'Due' } },
  { name: 'sentAt', kind: 'datetime', label: { ar: 'أُرسلت', en: 'Sent' } },
  { name: 'isPaid', kind: 'boolean', label: { ar: 'مدفوعة', en: 'Paid' }, required: true },
  { name: 'phone', kind: 'mobile', label: { ar: 'الجوال', en: 'Mobile' } },
  { name: 'quantity', kind: 'int', label: { ar: 'الكمية', en: 'Quantity' } },
  {
    name: 'status',
    kind: 'enum',
    label: { ar: 'الحالة', en: 'Status' },
    values: [
      { value: 'draft', label: { ar: 'مسودة', en: 'Draft' } },
      { value: 'sent', label: { ar: 'مرسلة', en: 'Sent' } },
    ],
  },
  { name: 'customerId', kind: 'ref', label: { ar: 'العميل', en: 'Customer' } },
];

describe('matchColumns', () => {
  it('finds each field by its Arabic or English header or its name, however spelled, once', () => {
    expect(
      matchColumns(
        ['ملاحظات', 'رقم الفاتوره *', 'المبلغ', 'due date', 'PAID', 'المبلغ', 'customer', ''],
        FIELDS,
      ),
    ).toEqual({ number: 1, amount: 2, dueDate: 3, isPaid: 4, customerId: 6 });
  });
});

describe('a file written and read back', () => {
  const records = [
    {
      number: '=1+1 <و> "س" _x0041_',
      amount: -14950,
      dueDate: '2026-01-15',
      sentAt: new Date('2026-01-15T06:30:00Z'),
      isPaid: true,
      phone: '+966551234567',
      quantity: 3,
      status: 'sent',
      customerId: 'شركة النور\nفرع الرياض',
    },
    { number: '007', amount: 5, dueDate: null, isPaid: false, status: 'draft' },
  ];
  const expected = [
    { ...records[0], sentAt: '2026-01-15T06:30:00.000Z' },
    {
      number: '007',
      amount: 5,
      dueDate: null,
      sentAt: null,
      isPaid: false,
      phone: null,
      quantity: null,
      status: 'draft',
      customerId: null,
    },
  ];
  const importBack = async (path: string) => {
    const out: Record<string, unknown>[] = [];
    for await (const { headers, rows } of readSheet(path)) {
      const at = matchColumns(headers, FIELDS);
      for (const r of rows)
        out.push(
          Object.fromEntries(
            FIELDS.map((f) => {
              const cell = readCell(f, r.cells[at[f.name]!]);
              return [f.name, cell.ok ? cell.value : cell.problem];
            }),
          ),
        );
    }
    return out;
  };
  for (const format of ['csv', 'xlsx'] satisfies SheetFormat[])
    for (const locale of ['ar', 'en'] as const)
      it(`is the same records, as ${format} in ${locale}`, async () => {
        const path = await save(
          `${locale}.${format}`,
          sheetChunks({ format, name: 'الفواتير', fields: FIELDS, rows: records, locale }),
        );
        expect(await importBack(path)).toEqual(expected);
      });

  it('opens in Excel as a right-to-left sheet with amounts and dates', async () => {
    const path = await save(
      'open.xlsx',
      sheetChunks({
        format: 'xlsx',
        name: 'الفواتير',
        fields: FIELDS,
        rows: records,
        locale: 'ar',
      }),
    );
    const book = new ExcelJS.Workbook();
    await book.xlsx.readFile(path);
    const sheet = book.getWorksheet('الفواتير')!;
    expect(sheet.views[0]).toMatchObject({ rightToLeft: true, state: 'frozen', ySplit: 1 });
    expect(sheet.getRow(1).getCell(1).font).toMatchObject({ bold: true });
    expect(sheet.getRow(2).getCell(1).value).toContain('=1+1 <و> "س"');
    expect(sheet.getRow(2).getCell(2)).toMatchObject({ value: -149.5, numFmt: '#,##0.00' });
    expect(sheet.getRow(2).getCell(3).value).toEqual(new Date('2026-01-15T00:00:00Z'));
    expect(sheet.getRow(2).getCell(6).value).toBe('0551234567');
  });

  it('lets go of the rows when the download stops', async () => {
    let closed = false;
    async function* endless() {
      try {
        for (let i = 0; ; i++) yield { number: await Promise.resolve(`${Math.random()}-${i}`) };
      } finally {
        closed = true;
      }
    }
    for await (const _ of sheetChunks({
      format: 'xlsx',
      name: 's',
      fields: FIELDS,
      rows: endless(),
      locale: 'ar',
    }))
      if (_.length > 1000) break;
    expect(closed).toBe(true);
  });
});

describe('workbookChunks', () => {
  it('names the columns as Excel does', () => {
    expect([0, 25, 26, 701, 702].map(columnLetters)).toEqual(['A', 'Z', 'AA', 'ZZ', 'AAA']);
  });
  it('gives two sheets of one name two names', async () => {
    const path = await save(
      'names.xlsx',
      workbookChunks([
        { name: 'a/b', columns: [{ header: 'x' }], rows: [['1']] },
        { name: 'a?b', columns: [{ header: 'x' }], rows: [] },
      ]),
    );
    const book = new ExcelJS.Workbook();
    await book.xlsx.readFile(path);
    expect(book.worksheets.map((s) => s.name)).toEqual(['a b', 'a b (2)']);
  });
});

describe('templateChunks', () => {
  it('has the columns, lists to pick from, and a guide on its own sheet; nothing to import', async () => {
    const path = await save('template.xlsx', templateChunks('الفواتير', FIELDS, 'ar'));
    const book = new ExcelJS.Workbook();
    // Not the lists: exceljs makes an object of each of their million cells. Read below.
    await book.xlsx.readFile(path, { ignoreNodes: ['dataValidations'] });
    expect(book.worksheets.map((s) => [s.name, s.state])).toEqual([
      ['الفواتير', 'visible'],
      ['الشرح', 'visible'],
      ['القوائم', 'hidden'],
    ]);
    const sheet = book.worksheets[0]!;
    expect(sheet.getRow(1).getCell(1).value).toBe('رقم الفاتورة *');
    const zip = await ZipFile.open(path);
    let xml = '';
    for await (const c of zip.read(zip.entries.get('xl/worksheets/sheet1.xml')!, 1_000_000))
      xml += c.toString();
    await zip.close();
    expect(xml).toContain(
      `type="list" allowBlank="1" showErrorMessage="1" sqref="H2:H1048576"><formula1>'القوائم'!$B$2:$B$3</formula1>`,
    );
    expect(book.getWorksheet('القوائم')!.getColumn(2).values).toEqual([
      undefined,
      'الحالة',
      'مسودة',
      'مرسلة',
    ]);
    let headers: string[] = [];
    let rows = 0;
    for await (const b of readSheet(path)) {
      headers = b.headers;
      rows += b.rows.length;
    }
    expect(rows).toBe(0);
    expect(Object.keys(matchColumns(headers, FIELDS))).toHaveLength(FIELDS.length);
  });
});
