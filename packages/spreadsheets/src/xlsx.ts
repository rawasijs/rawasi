export type CellFormat = 'text' | 'number' | 'integer' | 'money' | 'percent' | 'date' | 'datetime';

export interface SheetColumn<T> {
  header: string;
  value: (row: T) => string | number | Date | null | undefined;
  /** `money` takes halalas and shows SAR with two decimals. */
  format?: CellFormat;
  width?: number;
}

export interface SheetSpec<T> {
  name: string;
  columns: readonly SheetColumn<T>[];
  rows: Iterable<T>;
  /** Right-to-left sheet for Arabic (default true). */
  rtl?: boolean;
}

const NUM_FMT: Partial<Record<CellFormat, string>> = {
  number: '#,##0.##',
  integer: '#,##0',
  money: '#,##0.00',
  percent: '0.0%',
  date: 'yyyy-mm-dd',
  datetime: 'yyyy-mm-dd hh:mm',
};

const FORMULA_START = /^[=+\-@\t\r]/;

/** A sheet ready for `writeXlsx`; build it with `defineSheet` so each sheet keeps its own row type. */
export interface Sheet {
  readonly spec: SheetSpec<unknown>;
}

export function defineSheet<T>(spec: SheetSpec<T>): Sheet {
  return { spec: spec as unknown as SheetSpec<unknown> };
}

/**
 * An Excel workbook: one sheet per spec, bold frozen header, column formats, right-to-left by
 * default. Text that looks like a formula stays text. Needs `exceljs` installed.
 */
export async function writeXlsx(sheets: readonly Sheet[]): Promise<Uint8Array> {
  const { default: ExcelJS } = await import('exceljs');
  const book = new ExcelJS.Workbook();
  for (const { spec } of sheets) {
    const sheet = book.addWorksheet(spec.name.slice(0, 31).replace(/[\\/?*[\]:]/g, ' '), {
      views: [{ rightToLeft: spec.rtl ?? true, state: 'frozen', ySplit: 1 }],
    });
    sheet.columns = spec.columns.map((c) => ({
      header: c.header,
      width: c.width ?? Math.max(12, c.header.length + 4),
    }));
    sheet.getRow(1).font = { bold: true };
    spec.columns.forEach((c, i) => {
      const fmt = NUM_FMT[c.format ?? 'text'];
      if (fmt) sheet.getColumn(i + 1).numFmt = fmt;
    });
    for (const row of spec.rows) {
      sheet.addRow(
        spec.columns.map((c) => {
          const v = c.value(row);
          if (v === null || v === undefined) return null;
          if (c.format === 'money' && typeof v === 'number') return v / 100;
          if (typeof v === 'string' && FORMULA_START.test(v)) return `'${v}`;
          return v;
        }),
      );
    }
  }
  return new Uint8Array(await book.xlsx.writeBuffer());
}
