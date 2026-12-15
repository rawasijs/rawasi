/** A cell that starts like a formula is prefixed with `'` so a spreadsheet shows it as text (CSV injection). */
const FORMULA_START = /^[=+\-@\t\r]/;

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
  if (typeof value === 'string' && FORMULA_START.test(text)) text = `'${text}`;
  return /["\r\n]/.test(text) || text.includes(delimiter) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Rows to CSV text, safe to open in Excel. */
export function toCsv<T>(
  rows: Iterable<T>,
  columns: readonly Column<T>[],
  options: CsvOptions = {},
): string {
  const d = options.delimiter ?? ',';
  const lines = [columns.map((c) => cell(c.header, d)).join(d)];
  for (const row of rows) lines.push(columns.map((c) => cell(c.value(row), d)).join(d));
  return `${options.bom === false ? '' : '﻿'}${lines.join('\r\n')}\r\n`;
}

export interface ParsedCsv {
  headers: string[];
  rows: Record<string, string>[];
}

/**
 * RFC 4180 CSV: quoted fields, doubled quotes, line breaks inside quotes, CRLF or LF, an
 * optional BOM. The delimiter is guessed from the header line (`,` `;` or tab) unless given.
 * Headers are trimmed; empty lines are skipped.
 */
export function parseCsv(
  text: string,
  options: { delimiter?: string; maxRows?: number } = {},
): ParsedCsv {
  const src = text.replace(/^\uFEFF/, '');
  const firstLine = src.split(/\r?\n/, 1)[0] ?? '';
  const d =
    options.delimiter ??
    [',', ';', '\t']
      .map((c) => [c, firstLine.split(c).length] as const)
      .sort((a, b) => b[1] - a[1])[0]?.[0] ??
    ',';
  const records: string[][] = [];
  let field = '';
  let record: string[] = [];
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"' && field === '') quoted = true;
    else if (ch === d) {
      record.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      record.push(field);
      if (record.some((f) => f !== '')) records.push(record);
      record = [];
      field = '';
      if (options.maxRows && records.length > options.maxRows + 1)
        throw new Error(`More than ${options.maxRows} rows`);
    } else field += ch;
  }
  if (quoted) throw new Error('Unclosed quote in CSV');
  record.push(field);
  if (record.some((f) => f !== '')) records.push(record);
  if (options.maxRows && records.length > options.maxRows + 1)
    throw new Error(`More than ${options.maxRows} rows`);

  const headers = (records.shift() ?? []).map((h) => h.trim());
  return {
    headers,
    rows: records.map((r) => Object.fromEntries(headers.map((h, i) => [h, (r[i] ?? '').trim()]))),
  };
}
