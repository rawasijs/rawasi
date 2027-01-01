# @rawasi/spreadsheets

CSV and Excel files, in and out: written and read row by row, so a file of a million rows is never
whole in memory. No Excel library to install.

```bash
pnpm add @rawasi/spreadsheets
```

## Records out, and back in

Say once what each column is; the export, the template and the import follow it.

```ts
const FIELDS: SheetField[] = [
  { name: 'number', kind: 'string', label: { ar: 'رقم الفاتورة', en: 'Number' }, required: true },
  { name: 'amount', kind: 'money', label: { ar: 'المبلغ', en: 'Amount' }, required: true },
  { name: 'dueDate', kind: 'date', label: { ar: 'تاريخ الاستحقاق', en: 'Due date' } },
];

// Out: `rows` may be an async generator. Riyals, Riyadh's times, right to left in Arabic.
const chunks = sheetChunks({
  format: 'xlsx',
  name: 'الفواتير',
  fields: FIELDS,
  rows,
  locale: 'ar',
});
Readable.from(chunks).pipe(response);

// An empty workbook to fill in: lists to pick from, and a guide on a second sheet.
templateChunks('الفواتير', FIELDS, 'ar');

// In: .xlsx or CSV, known by its bytes (UTF-8, UTF-16, or Arabic Windows' own).
for await (const { headers, rows, progress } of readSheet(path, { maxRows: 1_000_000 })) {
  const at = matchColumns(headers, FIELDS); // «رقم الفاتوره» finds «رقم الفاتورة»
  for (const { line, cells } of rows) {
    const read = readCell(FIELDS[1], cells[at.amount]); // «١٬٢٥٠٫٥٠ ر.س» → 125050
    if (!read.ok) report(line, cellProblemText(read.problem, 'ar')); // `line` as Excel shows it
  }
}
```

`readSheet` throws a `SheetFileError` with a code when the whole file is wrong
(`SHEET_TYPE_NOT_SUPPORTED`, `SHEET_LOCKED`, `SHEET_EMPTY`, `SHEET_TOO_MANY_ROWS`…). A file made to
swell when unpacked is stopped at a limit (`SHEET_TOO_LARGE`: 200 times its size, past 64 MB).

## Small files

```ts
toCsv(rows, [{ header: 'الاسم', value: (r) => r.name }]); // BOM for Excel, formulas neutralized
const { headers, rows } = parseCsv(text, { maxRows: 5000 });
const { valid, errors } = validateRows(rows, checkRow); // errors carry the file's line numbers
await writeXlsx([defineSheet({ name: 'المبيعات', columns, rows })]); // RTL, money in SAR
```

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
