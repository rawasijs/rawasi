import { FORMULA_START } from './csv';
import { workbookChunks, type CellFormat } from './xlsx-write';

export type { CellFormat } from './xlsx-write';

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

/** A sheet ready for `writeXlsx`; build it with `defineSheet` so each sheet keeps its own row type. */
export interface Sheet {
  readonly spec: SheetSpec<unknown>;
}

export function defineSheet<T>(spec: SheetSpec<T>): Sheet {
  return { spec: spec as unknown as SheetSpec<unknown> };
}

function* cellsOf({ columns, rows }: SheetSpec<unknown>) {
  for (const row of rows)
    yield columns.map((c) => {
      const v = c.value(row);
      if (c.format === 'money' && typeof v === 'number') return v / 100;
      if (typeof v === 'string' && FORMULA_START.test(v)) return `'${v}`;
      return v;
    });
}

/**
 * An Excel workbook: one sheet per spec, bold frozen header, column formats, right-to-left by
 * default. Text that looks like a formula stays text. The whole file at once: for an export of any
 * length, `sheetChunks`.
 */
export async function writeXlsx(sheets: readonly Sheet[]): Promise<Uint8Array> {
  const chunks: Uint8Array[] = [];
  for await (const chunk of workbookChunks(
    sheets.map(({ spec }) => ({
      name: spec.name,
      columns: spec.columns,
      rows: cellsOf(spec),
      rtl: spec.rtl,
    })),
  ))
    chunks.push(chunk);
  return new Uint8Array(Buffer.concat(chunks));
}
