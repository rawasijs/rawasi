# @rawasi/spreadsheets

Safe CSV, CSV import validation, XLSX.

```bash
pnpm add @rawasi/spreadsheets
```

```ts
toCsv(rows, [{ header: 'الاسم', value: (r) => r.name }]); // BOM for Excel, formulas neutralized
const { headers, rows } = parseCsv(text, { maxRows: 5000 });
const { valid, errors } = validateRows(rows, checkRow); // errors carry the file's line numbers
await writeXlsx([defineSheet({ name: 'المبيعات', columns, rows })]); // RTL, money in SAR (needs exceljs)
```

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
