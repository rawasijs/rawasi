import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { parseCsv, toCsv } from '../csv';
import { missingHeaders, validateRows } from '../import';
import { defineSheet, writeXlsx } from '../xlsx';

type Row = { name: string; total: number; note: string | null };
const rows: Row[] = [
  { name: 'سارة', total: 14950, note: 'قال "مرحبا", ثم ذهب' },
  { name: '=HYPERLINK("http://evil")', total: -5, note: null },
];
const columns = [
  { header: 'الاسم', value: (r: Row) => r.name },
  { header: 'Total', value: (r: Row) => r.total },
  { header: 'Note', value: (r: Row) => r.note },
];

describe('CSV', () => {
  it('writes a BOM, quotes and neutralizes formulas', () => {
    const csv = toCsv(rows, columns);
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv).toContain('"قال ""مرحبا"", ثم ذهب"');
    expect(csv).toContain(`"'=HYPERLINK(""http://evil"")",-5,`);
  });
  it('round-trips through the parser', () => {
    const parsed = parseCsv(toCsv(rows, columns));
    expect(parsed.headers).toEqual(['الاسم', 'Total', 'Note']);
    expect(parsed.rows[0]).toEqual({ الاسم: 'سارة', Total: '14950', Note: 'قال "مرحبا", ثم ذهب' });
  });
  it('guesses the delimiter, handles line breaks in quotes and skips empty lines', () => {
    expect(parseCsv('a;b\n1;"x\ny"\n\n2;z\n').rows).toEqual([
      { a: '1', b: 'x\ny' },
      { a: '2', b: 'z' },
    ]);
  });
  it('refuses an unclosed quote and too many rows', () => {
    expect(() => parseCsv('a\n"open')).toThrow(/Unclosed/);
    expect(() => parseCsv('a\n1\n2\n3', { maxRows: 2 })).toThrow(/More than 2/);
  });
});

describe('imports', () => {
  it('reports problems with their line in the file', () => {
    const { rows: parsed } = parseCsv('sku,qty\nA1,5\n,x\nB2,3');
    const result = validateRows(parsed, (r) => {
      const errors = [];
      if (!r.sku) errors.push({ field: 'sku', message: 'required' });
      if (!/^\d+$/.test(r.qty ?? ''))
        errors.push({ field: 'qty', message: 'must be a whole number' });
      return errors.length
        ? { ok: false, errors }
        : { ok: true, value: { sku: r.sku!, qty: Number(r.qty) } };
    });
    expect(result.valid).toEqual([
      { line: 2, value: { sku: 'A1', qty: 5 } },
      { line: 4, value: { sku: 'B2', qty: 3 } },
    ]);
    expect(result.errors).toEqual([
      { line: 3, field: 'sku', message: 'required' },
      { line: 3, field: 'qty', message: 'must be a whole number' },
    ]);
  });
  it('lists missing headers', () => {
    expect(missingHeaders(['SKU ', 'name'], ['sku', 'qty'])).toEqual(['qty']);
  });
});

describe('XLSX', () => {
  it('writes an RTL sheet with money in SAR and formulas kept as text', async () => {
    const bytes = await writeXlsx([
      defineSheet<Row>({
        name: 'المبيعات',
        columns: [columns[0]!, { header: 'Total', value: (r) => r.total, format: 'money' }],
        rows,
      }),
    ]);
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(Buffer.from(bytes) as never);
    const sheet = book.getWorksheet('المبيعات')!;
    expect(sheet.views[0]?.rightToLeft).toBe(true);
    expect(sheet.getRow(1).getCell(1).value).toBe('الاسم');
    expect(sheet.getRow(2).getCell(2).value).toBe(149.5);
    expect(sheet.getColumn(2).numFmt).toBe('#,##0.00');
    expect(sheet.getRow(3).getCell(1).value).toBe(`'=HYPERLINK("http://evil")`);
  });
});
