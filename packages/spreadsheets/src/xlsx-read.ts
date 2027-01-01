import { SaxesParser } from 'saxes';
import { SheetFileError } from './errors';
import type { SheetCell, SheetLine } from './read';
import { ZipFile, type ZipEntry } from './zip';

/** The small parts (the workbook, its styles) are read whole: more than this is not one. */
const MAX_PART = 32 * 1024 * 1024;
/** Every distinct text of the workbook, kept in memory while its sheet is read. */
const MAX_SHARED = 128 * 1024 * 1024;
const MAX_SHEET = 8 * 1024 * 1024 * 1024;
/**
 * A sheet packs ten to fifty times smaller; one that unpacks to more than this many times its size
 * (past what is small either way) was made to swell, not to be read.
 */
const MAX_RATIO = 200;
const SMALL = 64 * 1024 * 1024;
const limitOf = (entry: ZipEntry, max: number) =>
  Math.min(max, Math.max(SMALL, entry.compressedSize * MAX_RATIO));
const MAX_CELL = 1_000_000;
/** Excel's last column is XFD. */
const LAST_COLUMN = 16_384;

/** `x:row` → `row`: some programs write every element with a prefix. */
const local = (name: string) => {
  const at = name.indexOf(':');
  return at < 0 ? name : name.slice(at + 1);
};
type Attributes = Record<string, string>;

/** Runs an XML entry through `on`, yielding after each piece so the caller can hand rows on. */
async function* parse(
  zip: ZipFile,
  entry: ZipEntry,
  maxBytes: number,
  on: {
    open?: (name: string, attributes: Attributes) => void;
    text?: (text: string) => void;
    close?: (name: string) => void;
  },
  onRead?: (done: number) => void,
): AsyncGenerator<void> {
  const parser = new SaxesParser({ xmlns: false, position: false });
  let broken: Error | undefined;
  parser.on('error', (e) => (broken ??= e));
  if (on.open) parser.on('opentag', (t) => on.open!(local(t.name), t.attributes));
  if (on.text) parser.on('text', on.text);
  if (on.close) parser.on('closetag', (t) => on.close!(local(t.name)));
  const decoder = new TextDecoder('utf-8');
  const check = () => {
    if (broken) throw new SheetFileError('SHEET_UNREADABLE', { why: broken.message });
  };
  for await (const bytes of zip.read(entry, maxBytes, onRead)) {
    parser.write(decoder.decode(bytes, { stream: true }));
    check();
    yield;
  }
  parser.write(decoder.decode()).close();
  check();
}

async function readAll(steps: AsyncGenerator<void>): Promise<void> {
  for await (const _ of steps);
}

/** `_x000D_` → the character it stands for. */
const unescape = (s: string) =>
  s.includes('_x')
    ? s.replace(/_x([0-9A-Fa-f]{4})_/g, (_, h: string) => String.fromCharCode(parseInt(h, 16)))
    : s;

/** Excel's built-in date formats; the others are known by their letters. */
const DATE_IDS = (id: number) =>
  (id >= 14 && id <= 22) ||
  (id >= 27 && id <= 36) ||
  (id >= 45 && id <= 47) ||
  (id >= 50 && id <= 58);
const isDateFormat = (code: string) =>
  /[dmyhs]/i.test(code.replace(/"[^"]*"|\\.|\[[^\]]*\]|_.|\*./g, '').replace(/general/gi, ''));

/** Excel's day number → the wall time it shows, as UTC. */
function fromSerial(value: number, from1904: boolean): Date {
  const days = from1904 ? value + 1462 : value < 60 ? value + 1 : value;
  return new Date(Math.round((days - 25_569) * 86_400_000));
}

/** `BC12` → 54: the column, from 0. */
function columnOf(ref: string): number {
  let n = 0;
  for (let i = 0; i < ref.length; i++) {
    const c = ref.charCodeAt(i);
    if (c < 65 || c > 90) break;
    n = n * 26 + (c - 64);
  }
  return n - 1;
}

interface Workbook {
  sheet: ZipEntry;
  shared?: ZipEntry;
  styles?: ZipEntry;
  from1904: boolean;
}

/** Follows the workbook's own links to its first visible sheet, its texts and its styles. */
async function openWorkbook(zip: ZipFile): Promise<Workbook> {
  const links = async (of: string) => {
    const folder = of.includes('/') ? of.slice(0, of.lastIndexOf('/') + 1) : '';
    const entry = zip.entries.get(`${folder}_rels/${of.slice(folder.length)}.rels`);
    const out = new Map<string, { type: string; target: string }>();
    if (entry)
      await readAll(
        parse(zip, entry, MAX_PART, {
          open: (name, a) => {
            if (name !== 'Relationship' || !a.Id || !a.Target || a.TargetMode === 'External')
              return;
            const target = a.Target.startsWith('/')
              ? a.Target.slice(1)
              : new URL(a.Target, `zip://x/${folder}`).pathname.slice(1);
            out.set(a.Id, { type: a.Type?.split('/').pop() ?? '', target });
          },
        }),
      );
    return out;
  };
  const main =
    [...(await links('')).values()].find((l) => l.type === 'officeDocument')?.target ??
    'xl/workbook.xml';
  const workbook = zip.entries.get(main);
  // A ZIP that is no workbook (a .docx, an archive), or one Excel's binary format (.xlsb) is in.
  if (!workbook || !main.endsWith('.xml')) throw new SheetFileError('SHEET_TYPE_NOT_SUPPORTED');
  const sheets: { id: string; visible: boolean }[] = [];
  let from1904 = false;
  let isWorkbook = false;
  await readAll(
    parse(zip, workbook, MAX_PART, {
      open: (name, a) => {
        if (name === 'workbook') isWorkbook = true;
        if (name === 'workbookPr') from1904 = a.date1904 === '1' || a.date1904 === 'true';
        if (name !== 'sheet') return;
        const id = Object.entries(a).find(([k]) => k !== 'sheetId' && local(k) === 'id')?.[1];
        if (id) sheets.push({ id, visible: !a.state || a.state === 'visible' });
      },
    }),
  );
  if (!isWorkbook) throw new SheetFileError('SHEET_TYPE_NOT_SUPPORTED');
  const related = await links(main);
  const entryOf = (type: string) => {
    const target = [...related.values()].find((l) => l.type === type)?.target;
    return target ? zip.entries.get(target) : undefined;
  };
  const worksheets = sheets.filter((s) => related.get(s.id)?.type === 'worksheet');
  const chosen = worksheets.find((s) => s.visible) ?? worksheets[0];
  const sheet = chosen && zip.entries.get(related.get(chosen.id)!.target);
  if (!sheet) throw new SheetFileError('SHEET_EMPTY');
  return { sheet, shared: entryOf('sharedStrings'), styles: entryOf('styles'), from1904 };
}

/** Which cell styles show a date. */
async function dateStyles(zip: ZipFile, entry: ZipEntry | undefined): Promise<boolean[]> {
  const formats = new Map<number, string>();
  const styles: boolean[] = [];
  let inCells = false;
  if (entry)
    await readAll(
      parse(zip, entry, MAX_PART, {
        open: (name, a) => {
          if (name === 'numFmt') formats.set(Number(a.numFmtId), a.formatCode ?? '');
          if (name === 'cellXfs') inCells = true;
          if (name === 'xf' && inCells) {
            const id = Number(a.numFmtId ?? 0);
            const code = formats.get(id);
            styles.push(code === undefined ? DATE_IDS(id) : isDateFormat(code));
          }
        },
        close: (name) => {
          if (name === 'cellXfs') inCells = false;
        },
      }),
    );
  return styles;
}

/** The workbook's texts, which its cells name by number. */
async function sharedTexts(zip: ZipFile, entry: ZipEntry | undefined): Promise<string[]> {
  const texts: string[] = [];
  let text = '';
  let inText = false;
  let reading = 0;
  if (entry)
    await readAll(
      parse(zip, entry, limitOf(entry, MAX_SHARED), {
        open: (name) => {
          if (name === 'si') text = '';
          // `rPh`: how a word is pronounced, not part of it.
          if (name === 'rPh') reading++;
          if (name === 't') inText = reading === 0;
        },
        text: (t) => {
          if (inText) text += t;
        },
        close: (name) => {
          if (name === 't') inText = false;
          if (name === 'rPh') reading--;
          if (name === 'si') texts.push(unescape(text));
        },
      }),
    );
  return texts;
}

/**
 * The rows of a workbook's first visible sheet, in pieces, each with its number as Excel shows it.
 * Formulas give their last result, dates the day and time they show (as UTC). A row keeps no more
 * than `maxColumns` cells and one: anything written past them is put in that one, so a row that is
 * too wide is known as one without a cell for each empty column before it.
 */
export async function* xlsxLines(
  path: string,
  onRead: (done: number) => void,
  maxColumns = LAST_COLUMN,
): AsyncGenerator<SheetLine[]> {
  const spare = Math.min(maxColumns, LAST_COLUMN - 1);
  const zip = await ZipFile.open(path);
  try {
    const book = await openWorkbook(zip);
    const isDate = await dateStyles(zip, book.styles);
    const shared = await sharedTexts(zip, book.shared);

    let lines: SheetLine[] = [];
    let row: SheetLine | undefined;
    let number = 0;
    let column = -1;
    let type = 'n';
    let style = 0;
    let value = '';
    let inCell = false;
    let inValue = false;
    const cellValue = (): SheetCell => {
      switch (type) {
        case 's':
          return shared[Number(value)] ?? null;
        case 'str':
        case 'inlineStr':
          return unescape(value);
        case 'b':
          return value.trim() === '1' || value.trim() === 'true';
        case 'e':
          return value;
        case 'd':
          return value;
        default: {
          if (value.trim() === '') return null;
          const n = Number(value);
          if (!Number.isFinite(n)) return value;
          return isDate[style] ? fromSerial(n, book.from1904) : n;
        }
      }
    };
    const steps = parse(
      zip,
      book.sheet,
      limitOf(book.sheet, MAX_SHEET),
      {
        open: (name, a) => {
          if (name === 'row') {
            number = a.r ? Number(a.r) : number + 1;
            row = { line: number, cells: [] };
            column = -1;
          } else if (name === 'c' && row) {
            column = a.r ? columnOf(a.r) : column + 1;
            type = a.t ?? 'n';
            style = Number(a.s ?? 0);
            value = '';
            inCell = true;
          } else if (inCell && (name === 'v' || name === 't')) inValue = true;
        },
        text: (t) => {
          if (!inValue) return;
          value += t;
          if (value.length > MAX_CELL)
            throw new SheetFileError('SHEET_UNREADABLE', { why: 'A cell longer than any' });
        },
        close: (name) => {
          if (name === 'v' || name === 't') inValue = false;
          else if (name === 'c' && row) {
            inCell = false;
            // Past the last column Excel has (XFD): nothing is kept there.
            if (column < 0 || column >= LAST_COLUMN) return;
            const cell = cellValue();
            if (column >= spare && (cell === null || cell === '')) return;
            const at = Math.min(column, spare);
            while (row.cells.length < at) row.cells.push(null);
            row.cells[at] = cell;
          } else if (name === 'row' && row) {
            lines.push(row);
            row = undefined;
          }
        },
      },
      onRead,
    );
    for await (const _ of steps) {
      if (lines.length === 0) continue;
      yield lines;
      lines = [];
    }
    if (lines.length) yield lines;
  } finally {
    await zip.close();
  }
}
