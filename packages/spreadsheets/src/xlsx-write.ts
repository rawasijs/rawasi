import { wellFormed } from './text';
import { zip, type ZipPart } from './zip';

export type CellFormat = 'text' | 'number' | 'integer' | 'money' | 'percent' | 'date' | 'datetime';
export type WrittenCell = string | number | boolean | Date | null | undefined;

/** Excel's own limits. */
const MAX_SHEET_ROWS = 1_048_576;
const MAX_CELL_TEXT = 32_767;

export interface SheetListValidation {
  /** The column, from 0. */
  column: number;
  /** Where the values are: `'Lists'!$A$1:$A$3`. */
  from: string;
}

/** One sheet of a workbook, its rows written as they arrive. */
export interface WorkbookSheet {
  name: string;
  columns: readonly { header: string; width?: number; format?: CellFormat }[];
  rows: Iterable<readonly WrittenCell[]> | AsyncIterable<readonly WrittenCell[]>;
  rtl?: boolean;
  /** Columns that take one value of a list. */
  lists?: readonly SheetListValidation[];
  hidden?: boolean;
}

const HEADER_STYLE = 1;
const STYLES: Readonly<Record<CellFormat, number>> = {
  text: 0,
  number: 2,
  integer: 3,
  money: 4,
  percent: 5,
  date: 6,
  datetime: 7,
};
/** A column typed into as text: `0551234567` keeps its zero. */
const TYPED_TEXT_STYLE = 8;

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const RELATIONS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006';

const xf = (numFmt: number, font = 0) =>
  `<xf numFmtId="${numFmt}" fontId="${font}" fillId="0" borderId="0" xfId="0"${numFmt ? ' applyNumberFormat="1"' : ''}${font ? ' applyFont="1"' : ''}/>`;
const STYLES_XML = `${XML}<styleSheet xmlns="${MAIN}"><numFmts count="4"><numFmt numFmtId="164" formatCode="#,##0.##"/><numFmt numFmtId="165" formatCode="0.0%"/><numFmt numFmtId="166" formatCode="yyyy\\-mm\\-dd"/><numFmt numFmtId="167" formatCode="yyyy\\-mm\\-dd\\ hh:mm"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="9">${xf(0)}${xf(0, 1)}${xf(164)}${xf(3)}${xf(4)}${xf(165)}${xf(166)}${xf(167)}${xf(49)}</cellXfs></styleSheet>`;

const ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  '\r': '_x000D_',
};
// Control characters XML cannot hold, and what would read as one of Excel's own `_x0041_` escapes.
const UNSAFE =
  // eslint-disable-next-line no-control-regex
  /[&<>"\r]|[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|_(?=x[0-9A-Fa-f]{4}_)/g;
const escapeXml = (s: string) =>
  wellFormed(s).replace(UNSAFE, (c) => (c === '_' ? '_x005F_' : (ESCAPES[c] ?? '')));

/** `0` → `A`, `26` → `AA`. */
export function columnLetters(index: number): string {
  let out = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26))
    out = String.fromCharCode(65 + ((n - 1) % 26)) + out;
  return out;
}

/** Excel's day number of an instant, read as UTC (1 = 1900-01-01). */
const serial = (d: Date) => d.getTime() / 86_400_000 + 25_569;

function cellXml(ref: string, value: WrittenCell, style: number): string {
  if (value === null || value === undefined || value === '') return '';
  const s = style ? ` s="${style}"` : '';
  switch (typeof value) {
    case 'number':
      return Number.isFinite(value) ? `<c r="${ref}"${s}><v>${value}</v></c>` : '';
    case 'boolean':
      return `<c r="${ref}"${s} t="b"><v>${value ? 1 : 0}</v></c>`;
    case 'string':
      return `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${escapeXml(value.slice(0, MAX_CELL_TEXT))}</t></is></c>`;
    default:
      return Number.isNaN(value.getTime()) ? '' : `<c r="${ref}"${s}><v>${serial(value)}</v></c>`;
  }
}

/** A sheet's name as Excel takes it: 31 characters, none of `\ / ? * [ ] :`. */
export const sheetName = (name: string) =>
  name
    .replace(/[\\/?*[\]:]/g, ' ')
    .slice(0, 31)
    .trim() || 'Sheet';

/** The sheet's XML from its rows; stops at Excel's last row and says whether rows are left. */
async function* sheetXml(
  sheet: WorkbookSheet,
  rows: AsyncIterator<readonly WrittenCell[]> | Iterator<readonly WrittenCell[]>,
  first: boolean,
  left: (next: readonly WrittenCell[]) => void,
  started?: readonly WrittenCell[],
): AsyncGenerator<string> {
  const letters = sheet.columns.map((_, i) => columnLetters(i));
  const styles = sheet.columns.map((c) => STYLES[c.format ?? 'text']);
  const line = (n: number, cells: readonly WrittenCell[], style?: number) => {
    let out = `<row r="${n}">`;
    for (let i = 0; i < letters.length; i++)
      out += cellXml(`${letters[i]}${n}`, cells[i], style ?? styles[i]!);
    return `${out}</row>`;
  };
  const typed = new Set((sheet.lists ?? []).map((l) => l.column));
  yield `${XML}<worksheet xmlns="${MAIN}"><sheetViews><sheetView${sheet.rtl === false ? '' : ' rightToLeft="1"'}${first ? ' tabSelected="1"' : ''} workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${sheet.columns
    .map((c, i) => {
      const style = c.format === 'text' && !typed.has(i) ? TYPED_TEXT_STYLE : styles[i]!;
      return `<col min="${i + 1}" max="${i + 1}" width="${c.width ?? Math.max(12, c.header.length + 4)}"${style ? ` style="${style}"` : ''} customWidth="1"/>`;
    })
    .join('')}</cols><sheetData>${line(
    1,
    sheet.columns.map((c) => c.header),
    HEADER_STYLE,
  )}`;
  let n = 1;
  let text = started ? line(++n, started) : '';
  for (;;) {
    const next = await rows.next();
    if (next.done) break;
    if (n === MAX_SHEET_ROWS) {
      left(next.value);
      break;
    }
    text += line(++n, next.value);
    if (text.length > 64 * 1024) {
      yield text;
      text = '';
    }
  }
  const lists = sheet.lists ?? [];
  const validations = lists.length
    ? `<dataValidations count="${lists.length}">${lists
        .map(
          (l) =>
            `<dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="${letters[l.column]}2:${letters[l.column]}${MAX_SHEET_ROWS}"><formula1>${escapeXml(l.from)}</formula1></dataValidation>`,
        )
        .join('')}</dataValidations>`
    : '';
  yield `${text}</sheetData>${validations}</worksheet>`;
}

/**
 * An `.xlsx` workbook in pieces, each row written as it arrives and then forgotten. More rows than
 * one sheet holds (1,048,576) go on in another: «المبيعات», «المبيعات (2)».
 */
export function workbookChunks(sheets: readonly WorkbookSheet[]): AsyncGenerator<Uint8Array> {
  async function* parts(): AsyncGenerator<ZipPart> {
    const written: { name: string; hidden: boolean }[] = [];
    const taken = new Set<string>();
    const nameFor = (name: string, part: number) => {
      const suffix = part > 1 ? ` (${part})` : '';
      let out = sheetName(name).slice(0, 31 - suffix.length) + suffix;
      for (let i = 2; taken.has(out.toLowerCase()); i++)
        out = `${sheetName(name).slice(0, 27)} (${i})`;
      taken.add(out.toLowerCase());
      return out;
    };
    for (const sheet of sheets) {
      const rows =
        Symbol.asyncIterator in sheet.rows
          ? sheet.rows[Symbol.asyncIterator]()
          : sheet.rows[Symbol.iterator]();
      try {
        let over: readonly WrittenCell[] | undefined;
        let part = 0;
        do {
          const started = over;
          over = undefined;
          part++;
          written.push({ name: nameFor(sheet.name, part), hidden: sheet.hidden ?? false });
          yield {
            name: `xl/worksheets/sheet${written.length}.xml`,
            text: sheetXml(sheet, rows, written.length === 1, (next) => (over = next), started),
          };
        } while (over);
      } finally {
        // A download closed halfway: whatever the rows came from is let go.
        await rows.return?.();
      }
    }
    const each = (f: (s: { name: string; hidden: boolean }, n: number) => string) =>
      written.map((s, i) => f(s, i + 1)).join('');
    const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
    yield { name: 'xl/styles.xml', text: [STYLES_XML] };
    yield {
      name: 'xl/workbook.xml',
      text: [
        `${XML}<workbook xmlns="${MAIN}" xmlns:r="${RELATIONS}"><sheets>${each((s, n) => `<sheet name="${escapeXml(s.name)}" sheetId="${n}"${s.hidden ? ' state="hidden"' : ''} r:id="rId${n}"/>`)}</sheets></workbook>`,
      ],
    };
    yield {
      name: 'xl/_rels/workbook.xml.rels',
      text: [
        `${XML}<Relationships xmlns="${PACKAGE}/relationships">${each((_, n) => `<Relationship Id="rId${n}" Type="${RELATIONS}/worksheet" Target="worksheets/sheet${n}.xml"/>`)}<Relationship Id="rId${written.length + 1}" Type="${RELATIONS}/styles" Target="styles.xml"/></Relationships>`,
      ],
    };
    yield {
      name: '_rels/.rels',
      text: [
        `${XML}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${RELATIONS}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      ],
    };
    yield {
      name: '[Content_Types].xml',
      text: [
        `${XML}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${type}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${type}.styles+xml"/>${each((_, n) => `<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="${type}.worksheet+xml"/>`)}</Types>`,
      ],
    };
  }
  return zip(parts());
}
