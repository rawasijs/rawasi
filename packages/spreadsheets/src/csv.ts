import { SheetFileError } from './errors';

/** A cell that starts like a formula is prefixed with `'` so a spreadsheet shows it as text (CSV injection). */
export const FORMULA_START = /^[=+\-@\t\r]/;
/** A negative amount starts with `-` and runs nothing. */
const NEGATIVE = /^-\d+(\.\d+)?$/;

export interface Column<T> {
  header: string;
  value: (row: T) => string | number | boolean | Date | null | undefined;
}

export interface CsvOptions {
  /** Byte order mark so Excel reads UTF-8 Arabic correctly (default true). */
  bom?: boolean;
  delimiter?: ',' | ';' | '\t';
}

function cell(
  value: string | number | boolean | Date | null | undefined,
  delimiter: string,
): string {
  if (value === null || value === undefined) return '';
  let text = value instanceof Date ? value.toISOString() : String(value);
  if (typeof value === 'string' && FORMULA_START.test(text) && !NEGATIVE.test(text))
    text = `'${text}`;
  return /["\r\n]/.test(text) || text.includes(delimiter) ? `"${text.replace(/"/g, '""')}"` : text;
}

const csvLine = <T>(row: T, columns: readonly Column<T>[], delimiter: string) =>
  columns.map((c) => cell(c.value(row), delimiter)).join(delimiter) + '\r\n';

const csvHeader = <T>(columns: readonly Column<T>[], options: CsvOptions, delimiter: string) =>
  `${options.bom === false ? '' : '\uFEFF'}${columns.map((c) => cell(c.header, delimiter)).join(delimiter)}\r\n`;

/** Rows to CSV text, safe to open in Excel. */
export function toCsv<T>(
  rows: Iterable<T>,
  columns: readonly Column<T>[],
  options: CsvOptions = {},
): string {
  const d = options.delimiter ?? ',';
  const lines = [csvHeader(columns, options, d)];
  for (const row of rows) lines.push(csvLine(row, columns, d));
  return lines.join('');
}

/** `toCsv` in pieces, as the rows arrive: for an export of any length. */
export async function* csvChunks<T>(
  rows: Iterable<T> | AsyncIterable<T>,
  columns: readonly Column<T>[],
  options: CsvOptions = {},
): AsyncGenerator<string> {
  const d = options.delimiter ?? ',';
  let text = csvHeader(columns, options, d);
  for await (const row of rows) {
    text += csvLine(row, columns, d);
    if (text.length > 64 * 1024) {
      yield text;
      text = '';
    }
  }
  if (text) yield text;
}

/** The longest one cell may be (Excel's own limit is 32,767): past it, a quote was never closed. */
const MAX_CELL = 1_000_000;

/** The delimiter of a header line: `,`, `;` or tab, whichever it has most of. */
export function guessDelimiter(firstLine: string): string {
  return [',', ';', '\t']
    .map((c) => [c, firstLine.split(c).length] as const)
    .sort((a, b) => b[1] - a[1])[0]![0];
}

const QUOTE = 34;
const LF = 10;
const CR = 13;

/**
 * RFC 4180 CSV, fed in pieces cut anywhere: quoted fields, doubled quotes, line breaks inside
 * quotes, CRLF, LF or CR. `onRecord` gets every record, the empty ones too (they count as lines).
 */
export class CsvParser {
  private record: string[] = [];
  private field = '';
  private quoted = false;
  /** The last piece ended on a quote inside a quoted field: its end, or half of a doubled one. */
  private atQuote = false;
  /** The last piece ended on CR: an LF after it is the same line break. */
  private atCr = false;
  private readonly delimiter: number;

  constructor(
    delimiter: string,
    private readonly onRecord: (cells: string[]) => void,
  ) {
    this.delimiter = delimiter.charCodeAt(0);
  }

  push(text: string): void {
    const n = text.length;
    if (n === 0) return;
    let i = 0;
    if (this.atQuote) {
      this.atQuote = false;
      if (text.charCodeAt(0) === QUOTE) {
        this.field += '"';
        i = 1;
      } else this.quoted = false;
    }
    if (this.atCr) {
      this.atCr = false;
      if (text.charCodeAt(0) === LF) i = 1;
    }
    let start = i;
    while (i < n) {
      if (this.quoted) {
        const q = text.indexOf('"', i);
        this.field += text.slice(i, q < 0 ? n : q);
        if (this.field.length > MAX_CELL) throw unclosed();
        if (q < 0) return;
        if (q + 1 === n) {
          this.atQuote = true;
          return;
        }
        if (text.charCodeAt(q + 1) === QUOTE) {
          this.field += '"';
          i = q + 2;
        } else {
          this.quoted = false;
          i = q + 1;
        }
        start = i;
        continue;
      }
      const c = text.charCodeAt(i);
      if (c === this.delimiter) {
        this.record.push(this.field + text.slice(start, i));
        this.field = '';
        start = ++i;
      } else if (c === LF || c === CR) {
        this.record.push(this.field + text.slice(start, i));
        this.field = '';
        this.flush();
        i++;
        if (c === CR) {
          if (i === n) this.atCr = true;
          else if (text.charCodeAt(i) === LF) i++;
        }
        start = i;
      } else if (c === QUOTE && i === start && this.field === '') {
        this.quoted = true;
        start = ++i;
      } else i++;
    }
    if (start < n) this.field += text.slice(start);
    if (this.field.length > MAX_CELL) throw unclosed();
  }

  /** The end of the text: the last line, with or without a line break after it. */
  end(): void {
    if (this.quoted && !this.atQuote) throw unclosed();
    if (this.field === '' && this.record.length === 0) return;
    this.record.push(this.field);
    this.field = '';
    this.flush();
  }

  private flush(): void {
    const record = this.record;
    this.record = [];
    this.onRecord(record);
  }
}

const unclosed = () => new SheetFileError('SHEET_UNREADABLE', { why: 'Unclosed quote in CSV' });

export interface ParsedCsv {
  headers: string[];
  rows: Record<string, string>[];
}

/**
 * RFC 4180 CSV: quoted fields, doubled quotes, line breaks inside quotes, CRLF or LF, an
 * optional BOM. The delimiter is guessed from the header line (`,` `;` or tab) unless given.
 * Headers are trimmed; empty lines are skipped. The whole text at once: for a file of any length,
 * `readSheet`.
 */
export function parseCsv(
  text: string,
  options: { delimiter?: string; maxRows?: number } = {},
): ParsedCsv {
  const src = text.replace(/^\uFEFF/, '');
  const records: string[][] = [];
  const parser = new CsvParser(
    options.delimiter ?? guessDelimiter(src.split(/\r?\n/, 1)[0] ?? ''),
    (record) => {
      if (record.every((f) => f === '')) return;
      records.push(record);
      if (options.maxRows && records.length > options.maxRows + 1)
        throw new Error(`More than ${options.maxRows} rows`);
    },
  );
  try {
    parser.push(src);
    parser.end();
  } catch (e) {
    if (e instanceof SheetFileError) throw new Error('Unclosed quote in CSV', { cause: e });
    throw e;
  }
  const headers = (records.shift() ?? []).map((h) => h.trim());
  return {
    headers,
    rows: records.map((r) => Object.fromEntries(headers.map((h, i) => [h, (r[i] ?? '').trim()]))),
  };
}
