import { open, type FileHandle } from 'node:fs/promises';
import { CsvParser, guessDelimiter } from './csv';
import { SheetFileError } from './errors';
import { xlsxLines } from './xlsx-read';
import { pieces } from './zip';

/** A cell as the file holds it: CSV gives text, Excel numbers, dates (the time shown, as UTC) and yes/no too. */
export type SheetCell = string | number | boolean | Date | null;

export interface SheetLine {
  /** Its number as Excel shows it: the header is usually 1. */
  line: number;
  cells: SheetCell[];
}

export interface SheetBatch {
  /** The first line with anything in it, trimmed. A column without a name is `''`. */
  headers: string[];
  /** Lines with something in them, each as long as the headers. */
  rows: SheetLine[];
  /** How much of the file has been read, from 0 to 1. */
  progress: number;
}

export interface ReadSheetOptions {
  /** Rows handed over at a time (default 1000). */
  batchSize?: number;
  /** More rows than this is `SHEET_TOO_MANY_ROWS`. */
  maxRows?: number;
  /** More columns than this is `SHEET_TOO_MANY_COLUMNS` (default 200). */
  maxColumns?: number;
}

const ZIP = [0x50, 0x4b, 0x03, 0x04];
/** An old `.xls`, or a workbook behind a password: both are in this container. */
const OLE = [0xd0, 0xcf, 0x11, 0xe0];
const starts = (bytes: Uint8Array, magic: number[]) => magic.every((b, i) => bytes[i] === b);

/** What a file is, from its first bytes (never its name). */
export function sheetKind(head: Uint8Array): 'xlsx' | 'csv' | null {
  if (starts(head, ZIP)) return 'xlsx';
  if (starts(head, OLE)) return null;
  const utf16 = (head[0] === 0xff && head[1] === 0xfe) || (head[0] === 0xfe && head[1] === 0xff);
  // Text has no zero bytes; a PDF or an image starts with its own mark.
  if (!utf16 && head.subarray(0, 4096).includes(0)) return null;
  return /^(%PDF|\x89PNG|\xff\xd8\xff|GIF8|\{\\rtf|<)/.test(
    Buffer.from(head.subarray(0, 8)).toString('latin1'),
  )
    ? null
    : 'csv';
}

/**
 * How a CSV is written: UTF-8, Excel's «Unicode text» (UTF-16), or what Excel on an Arabic Windows
 * saves as plain CSV (windows-1256), known by bytes UTF-8 cannot have.
 */
async function encodingOf(file: FileHandle, size: number): Promise<string> {
  const utf8 = new TextDecoder('utf-8', { fatal: true });
  let first = true;
  for await (const chunk of pieces(file, 0, size)) {
    if (first && chunk[0] === 0xff && chunk[1] === 0xfe) return 'utf-16le';
    if (first && chunk[0] === 0xfe && chunk[1] === 0xff) return 'utf-16be';
    first = false;
    try {
      utf8.decode(chunk, { stream: true });
    } catch {
      return 'windows-1256';
    }
  }
  return 'utf-8';
}

async function* csvLines(
  path: string,
  onRead: (done: number) => void,
): AsyncGenerator<SheetLine[]> {
  const file = await open(path, 'r');
  try {
    const { size } = await file.stat();
    const decoder = new TextDecoder(await encodingOf(file, size));
    let lines: SheetLine[] = [];
    let number = 0;
    let parser: CsvParser | undefined;
    let head = '';
    const start = () => {
      parser = new CsvParser(guessDelimiter(head.split(/\r\n|\r|\n/, 1)[0]!), (cells) =>
        lines.push({ line: ++number, cells }),
      );
      parser.push(head);
    };
    for await (const chunk of pieces(file, 0, size, (read) => onRead(read / size))) {
      const text = decoder.decode(chunk, { stream: true });
      if (parser) parser.push(text);
      else {
        // The first line decides the delimiter, so it is waited for (within reason).
        head += text;
        if (/[\r\n]/.test(head) || head.length > 256 * 1024) start();
      }
      if (lines.length === 0) continue;
      yield lines;
      lines = [];
    }
    if (!parser) start();
    parser!.push(decoder.decode());
    parser!.end();
    if (lines.length) yield lines;
  } finally {
    await file.close();
  }
}

const blank = (c: SheetCell | undefined) =>
  c === null || c === undefined || (typeof c === 'string' && c.trim() === '');

const headerText = (c: SheetCell | undefined): string =>
  blank(c) ? '' : (c instanceof Date ? c.toISOString().slice(0, 10) : String(c)).trim();

/**
 * Reads a sheet row by row, `.xlsx` or CSV (known by its bytes): never the whole file in
 * memory, only a batch at a time and an Excel file's own list of texts. The first line with anything in it is
 * the header; empty lines are skipped, and every row keeps its line number as Excel shows it. An
 * Excel file gives its first visible sheet. Throws `SheetFileError` when the file cannot be read.
 * A file with a header and no rows gives one batch with none.
 */
export async function* readSheet(
  path: string,
  options: ReadSheetOptions = {},
): AsyncGenerator<SheetBatch> {
  const { batchSize = 1000, maxRows = Infinity, maxColumns = 200 } = options;
  const file = await open(path, 'r');
  let head: Buffer;
  try {
    const buffer = Buffer.alloc(4096);
    head = buffer.subarray(0, (await file.read(buffer, 0, buffer.length, 0)).bytesRead);
  } finally {
    await file.close();
  }
  if (head.length === 0) throw new SheetFileError('SHEET_EMPTY');
  const kind = sheetKind(head);
  if (!kind) throw new SheetFileError('SHEET_TYPE_NOT_SUPPORTED');

  let progress = 0;
  const onRead = (p: number) => (progress = p);
  const lines = kind === 'xlsx' ? xlsxLines(path, onRead, maxColumns) : csvLines(path, onRead);
  let headers: string[] | undefined;
  let rows: SheetLine[] = [];
  let count = 0;
  for await (const piece of lines) {
    for (const { line, cells } of piece) {
      if (cells.every(blank)) continue;
      if (!headers) {
        headers = cells.map(headerText);
        while (headers.at(-1) === '') headers.pop();
        if (headers.length > maxColumns)
          throw new SheetFileError('SHEET_TOO_MANY_COLUMNS', { maxColumns });
        continue;
      }
      // Only what is under a header counts: a note beside the table is no row.
      const under = headers.map((_, i) => (blank(cells[i]) ? null : cells[i]!));
      if (under.every((c) => c === null)) continue;
      if (++count > maxRows) throw new SheetFileError('SHEET_TOO_MANY_ROWS', { maxRows });
      rows.push({ line, cells: under });
      if (rows.length < batchSize) continue;
      yield { headers, rows, progress };
      rows = [];
    }
  }
  if (!headers) throw new SheetFileError('SHEET_EMPTY');
  if (rows.length || count === 0) yield { headers, rows, progress: 1 };
}

/** The header and the first few rows: what a person matches the columns by. */
export async function sheetHead(
  path: string,
  rows = 5,
  options: Pick<ReadSheetOptions, 'maxColumns'> = {},
): Promise<Pick<SheetBatch, 'headers' | 'rows'>> {
  for await (const batch of readSheet(path, { ...options, batchSize: rows }))
    return { headers: batch.headers, rows: batch.rows };
  throw new SheetFileError('SHEET_EMPTY');
}
