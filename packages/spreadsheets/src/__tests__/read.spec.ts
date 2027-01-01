import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import ExcelJS from 'exceljs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CsvParser } from '../csv';
import { SheetFileError } from '../errors';
import { readSheet, sheetHead, sheetKind, type SheetLine } from '../read';
import { zip, ZipFile } from '../zip';

let dir: string;
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'sheets-'));
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

let n = 0;
const file = (content: string | Uint8Array) => {
  const path = join(dir, `f${++n}`);
  writeFileSync(path, content);
  return path;
};
async function read(path: string, options: Parameters<typeof readSheet>[1] = {}) {
  let headers: string[] = [];
  const rows: SheetLine[] = [];
  const progress: number[] = [];
  for await (const b of readSheet(path, options)) {
    headers = b.headers;
    rows.push(...b.rows);
    progress.push(b.progress);
  }
  return { headers, rows, progress };
}
const code = (p: Promise<unknown>) =>
  p.then(
    () => 'no error',
    (e: unknown) => (e instanceof SheetFileError ? e.code : String(e)),
  );
const zipOf = async (parts: Record<string, string>) => {
  const chunks: Uint8Array[] = [];
  for await (const c of zip(Object.entries(parts).map(([name, text]) => ({ name, text: [text] }))))
    chunks.push(c);
  return Buffer.concat(chunks);
};

describe('CsvParser', () => {
  it('reads the same records wherever the text is cut', () => {
    const text = 'a;"x ""y"""\r\n"line\r\nbreak";ب\r\n\r\nlast;""\r\n';
    const whole: string[][] = [];
    const p = new CsvParser(';', (r) => whole.push(r));
    p.push(text);
    p.end();
    expect(whole).toEqual([['a', 'x "y"'], ['line\r\nbreak', 'ب'], [''], ['last', '']]);
    for (let size = 1; size < 6; size++) {
      const pieces: string[][] = [];
      const q = new CsvParser(';', (r) => pieces.push(r));
      for (let i = 0; i < text.length; i += size) q.push(text.slice(i, i + size));
      q.end();
      expect(pieces).toEqual(whole);
    }
  });
  it('stops at a quote that is never closed, before it swallows the file', () => {
    const p = new CsvParser(',', () => undefined);
    p.push('a,"open');
    expect(() => {
      for (let i = 0; i < 2000; i++) p.push('x'.repeat(1000));
    }).toThrow(SheetFileError);
  });
});

describe('readSheet, CSV', () => {
  it('keeps the line numbers Excel shows, past empty lines', async () => {
    const r = await read(
      file('\uFEFF\r\nالاسم,المبلغ,\r\nسارة,5\r\n,,\r\nخالد,7,extra\r\n,,note\r\n'),
    );
    expect(r.headers).toEqual(['الاسم', 'المبلغ']);
    expect(r.rows).toEqual([
      { line: 3, cells: ['سارة', '5'] },
      { line: 5, cells: ['خالد', '7'] },
    ]);
  });
  it('reads what Excel on an Arabic Windows saves: windows-1256, and Unicode text', async () => {
    // «سارة,1» in windows-1256.
    const ansi = Buffer.from([0xd3, 0xc7, 0xd1, 0xc9, 0x2c, 0x31, 0x0d, 0x0a]);
    expect((await read(file(Buffer.concat([ansi, ansi])))).rows[0]!.cells).toEqual(['سارة', '1']);
    const utf16 = Buffer.from('\uFEFFالاسم\tالعدد\r\nسارة\t1\r\n', 'utf16le');
    expect(await read(file(utf16))).toMatchObject({
      headers: ['الاسم', 'العدد'],
      rows: [{ line: 2, cells: ['سارة', '1'] }],
    });
  });
  it('hands rows over in batches, with how much was read', async () => {
    const path = file(`n\n${Array.from({ length: 2500 }, (_, i) => i).join('\n')}`);
    const sizes: number[] = [];
    let last = 0;
    for await (const b of readSheet(path)) {
      sizes.push(b.rows.length);
      last = b.progress;
    }
    expect(sizes).toEqual([1000, 1000, 500]);
    expect(last).toBe(1);
  });
  it('gives the header of a file with no rows, and the first rows of any', async () => {
    expect(await read(file('a,b'))).toMatchObject({ headers: ['a', 'b'], rows: [] });
    const head = await sheetHead(file('a\n1\n2\n3\n'), 2);
    expect(head).toEqual({
      headers: ['a'],
      rows: [
        { line: 2, cells: ['1'] },
        { line: 3, cells: ['2'] },
      ],
    });
  });
  it('refuses what it cannot read, by code', async () => {
    expect(await code(read(file('')))).toBe('SHEET_EMPTY');
    expect(await code(read(file('\n\n , \n')))).toBe('SHEET_EMPTY');
    expect(await code(read(file('%PDF-1.7')))).toBe('SHEET_TYPE_NOT_SUPPORTED');
    expect(await code(read(file(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0]))))).toBe(
      'SHEET_TYPE_NOT_SUPPORTED',
    );
    expect(await code(read(file('a\n1\n2\n3'), { maxRows: 2 }))).toBe('SHEET_TOO_MANY_ROWS');
    expect(await code(read(file('a,b,c\n1'), { maxColumns: 2 }))).toBe('SHEET_TOO_MANY_COLUMNS');
    expect(await code(read(file('a\n"open')))).toBe('SHEET_UNREADABLE');
    expect(sheetKind(Buffer.from('<html>'))).toBeNull();
  });
});

describe('readSheet, Excel', () => {
  it('reads what Excel keeps: texts, numbers, dates, formulas, yes/no, links, gaps', async () => {
    const book = new ExcelJS.Workbook();
    const hidden = book.addWorksheet('مخفية', { state: 'hidden' });
    hidden.addRow(['not this one']);
    const sheet = book.addWorksheet('الفواتير');
    sheet.addRow(['رقم', 'نص', 'مبلغ', 'تاريخ', 'وقت', 'صيغة', 'نعم', 'رابط']);
    sheet.addRow([]);
    sheet.addRow([
      '007',
      { richText: [{ text: 'غني ' }, { text: 'النص', font: { bold: true } }] },
      149.5,
      new Date('2026-01-15T00:00:00Z'),
      new Date('2026-01-15T09:30:00Z'),
      { formula: 'C3*2', result: 299 },
      true,
      { text: 'موقع', hyperlink: 'https://example.com' },
    ]);
    sheet.getCell('D3').numFmt = 'dd/mm/yyyy';
    sheet.getCell('E3').numFmt = 'yyyy-mm-dd hh:mm';
    sheet.getCell('C4').value = 5;
    const path = join(dir, 'book.xlsx');
    await book.xlsx.writeFile(path);
    const r = await read(path);
    expect(r.headers).toEqual(['رقم', 'نص', 'مبلغ', 'تاريخ', 'وقت', 'صيغة', 'نعم', 'رابط']);
    expect(r.rows).toEqual([
      {
        line: 3,
        cells: [
          '007',
          'غني النص',
          149.5,
          new Date('2026-01-15T00:00:00Z'),
          new Date('2026-01-15T09:30:00Z'),
          299,
          true,
          'موقع',
        ],
      },
      { line: 4, cells: [null, null, 5, null, null, null, null, null] },
    ]);
    expect(r.progress.at(-1)).toBe(1);
  });

  const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const book = (sheet: string, more: Record<string, string> = {}) =>
    zipOf({
      'xl/workbook.xml': `<x:workbook xmlns:x="m" xmlns:r="${REL}"><x:workbookPr date1904="1"/><x:sheets><x:sheet name="S" sheetId="1" r:id="a"/></x:sheets></x:workbook>`,
      'xl/_rels/workbook.xml.rels': `<Relationships><Relationship Id="a" Type="${REL}/worksheet" Target="/xl/worksheets/s.xml"/><Relationship Id="b" Type="${REL}/styles" Target="styles.xml"/><Relationship Id="c" Type="${REL}/sharedStrings" Target="sharedStrings.xml"/></Relationships>`,
      'xl/worksheets/s.xml': sheet,
      ...more,
    });

  it('reads other programs’ ways: prefixed names, no cell addresses, dates from 1904, escapes', async () => {
    const path = file(
      await book(
        '<x:worksheet xmlns:x="m"><x:sheetData><x:row><x:c t="s"><x:v>0</x:v></x:c><x:c t="inlineStr"><x:is><x:t>b</x:t></x:is></x:c></x:row><x:row><x:c s="1"><x:v>0</x:v></x:c><x:c t="str"><x:v>a_x0041_&amp;</x:v></x:c></x:row></x:sheetData></x:worksheet>',
        {
          'xl/styles.xml':
            '<styleSheet><cellStyleXfs><xf numFmtId="14"/></cellStyleXfs><cellXfs><xf numFmtId="0"/><xf numFmtId="14"/></cellXfs></styleSheet>',
          'xl/sharedStrings.xml':
            '<sst><si><r><t>ح</t></r><rPh><t>no</t></rPh><r><t>رف</t></r></si></sst>',
        },
      ),
    );
    expect(await read(path)).toMatchObject({
      headers: ['حرف', 'b'],
      rows: [{ line: 2, cells: [new Date('1904-01-01T00:00:00Z'), 'aA&'] }],
    });
  });

  it('refuses a ZIP that is no workbook, broken XML and a file cut short', async () => {
    expect(await code(read(file(await zipOf({ 'word/document.xml': '<a/>' }))))).toBe(
      'SHEET_TYPE_NOT_SUPPORTED',
    );
    expect(await code(read(file(await book('<worksheet><sheetData><row></worksheet>'))))).toBe(
      'SHEET_UNREADABLE',
    );
    const whole = await book('<worksheet/>');
    expect(await code(read(file(whole.subarray(0, whole.length - 30))))).toBe('SHEET_UNREADABLE');
    expect(await code(read(file(whole)))).toBe('SHEET_EMPTY');
  });

  it('stops a part that unpacks to more than it should, after a few pieces of it', async () => {
    // 5 MB of spaces, a few KB on disk.
    const zip = await ZipFile.open(file(await zipOf({ 'big.xml': ' '.repeat(5_000_000) })));
    let read = 0;
    const all = async () => {
      for await (const c of zip.read(zip.entries.get('big.xml')!, 100_000)) read += c.length;
    };
    expect(await code(all())).toBe('SHEET_TOO_LARGE');
    expect(read).toBeLessThanOrEqual(100_000);
    await zip.close();
  });

  it('refuses a small file made to swell, before it takes the memory or the time', async () => {
    const swollen = await zipOf({
      'xl/workbook.xml':
        '<workbook xmlns:r="r"><sheets><sheet name="a" sheetId="1" r:id="s"/></sheets></workbook>',
      'xl/_rels/workbook.xml.rels':
        '<Relationships><Relationship Id="s" Type="x/worksheet" Target="sheet.xml"/><Relationship Id="t" Type="x/sharedStrings" Target="texts.xml"/></Relationships>',
      'xl/texts.xml': `<sst>${`<si><t>${'ab'.repeat(500)}</t></si>`.repeat(70_000)}</sst>`,
      'xl/sheet.xml': '<worksheet/>',
    });
    expect(swollen.length).toBeLessThan(500_000);
    expect(await code(sheetHead(file(swollen)))).toBe('SHEET_TOO_LARGE');
  });

  it('keeps no cell for each empty column before a far one', async () => {
    const far = '<row><c r="XFD1"/></row>'.repeat(80_000);
    const wide = await book(`<worksheet><sheetData>${far}</sheetData></worksheet>`);
    const started = process.memoryUsage().arrayBuffers;
    expect(await code(read(file(wide)))).toBe('SHEET_EMPTY');
    expect(process.memoryUsage().arrayBuffers - started).toBeLessThan(200_000_000);
    const header = (cell: string) =>
      `<worksheet><sheetData><row><c r="A1" t="str"><v>name</v></c>${cell}</row><row><c r="A2" t="str"><v>x</v></c><c r="XFD2"><v>5</v></c></row></sheetData></worksheet>`;
    // Written or not, what is past the last column allowed is told apart.
    expect(await code(read(file(await book(header('<c r="XFD1"><v>1</v></c>')))))).toBe(
      'SHEET_TOO_MANY_COLUMNS',
    );
    expect(await read(file(await book(header('<c r="XFD1"/>'))))).toMatchObject({
      headers: ['name'],
      rows: [{ line: 2, cells: ['x'] }],
    });
    expect(
      await code(read(file(await book(header('<c r="C1"><v>1</v></c>'))), { maxColumns: 2 })),
    ).toBe('SHEET_TOO_MANY_COLUMNS');
    expect(
      (await read(file(await book(header('<c r="B1"><v>1</v></c>'))), { maxColumns: 2 })).headers,
    ).toEqual(['name', '1']);
  });
});
