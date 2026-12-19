import {
  businessInstant,
  cleanText,
  formatSaudiMobile,
  isCivilDate,
  latinNumeric,
  normalizeSaudiMobile,
  searchKey,
  toBusinessParts,
  toDecimalString,
  toHalalas,
  type Locale,
} from '@rawasi/shared';
import { csvChunks, FORMULA_START } from './csv';
import type { CellProblemCode } from './problems';
import type { SheetCell } from './read';
import { wellFormed } from './text';
import { workbookChunks, type CellFormat, type WrittenCell } from './xlsx-write';

/** What a column holds, and so how a cell of it is read and written. */
export type SheetFieldKind =
  | 'string'
  | 'text'
  | 'int'
  /** Riyals in the file, halalas in the app. */
  | 'money'
  | 'boolean'
  /** A civil date. */
  | 'date'
  /** An instant: Riyadh's time in the file. */
  | 'datetime'
  | 'uuid'
  | 'mobile'
  | 'enum'
  /** Another record, by its name in the file (or its id). */
  | 'ref';

export type SheetLabel = Record<Locale, string>;

/** One field of a record as a column of a sheet. */
export interface SheetField {
  /** The field's name in the app: `dueDate`. */
  name: string;
  kind: SheetFieldKind;
  /** The column's header. */
  label: SheetLabel;
  required?: boolean;
  /** For `enum`: its values, shown and typed by their labels. */
  values?: readonly { value: string; label: SheetLabel }[];
}

export type CellResult =
  { ok: true; value: string | number | boolean | null } | { ok: false; problem: CellProblemCode };

const ok = (value: string | number | boolean | null): CellResult => ({ ok: true, value });
const bad = (problem: CellProblemCode): CellResult => ({ ok: false, problem });

const YES = new Set(['true', 'yes', 'y', '1', 'نعم', 'صح', 'ايه', '✓', '✔']);
const NO = new Set(['false', 'no', 'n', '0', 'لا', 'خطا', '✗', '✘']);
const YES_NO: Record<Locale, readonly [string, string]> = { ar: ['نعم', 'لا'], en: ['Yes', 'No'] };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const CURRENCY = /ر\s*\.\s*س\.?|ريال(\s+سعودي)?|sar|sr|﷼|\u20c1/gi;
/** Postgres `integer`. */
const MAX_INT = 2_147_483_647;
const DAY = 86_400_000;

/** A cell as text, the way a person reads it in the file. */
export function cellText(cell: SheetCell | undefined): string {
  if (cell === null || cell === undefined) return '';
  if (cell instanceof Date) {
    const iso = cell.toISOString();
    return iso.endsWith('T00:00:00.000Z') ? iso.slice(0, 10) : iso.slice(0, 16).replace('T', ' ');
  }
  // The `'` a CSV export puts before what could run as a formula comes off again.
  const text = String(cell);
  return cleanText(
    wellFormed(
      text.startsWith("'") && FORMULA_START.test(text.slice(1)) ? text.slice(1) : text,
      // eslint-disable-next-line no-control-regex
    ).replace(/\u0000/g, ''),
  );
}

const two = (n: string) => n.padStart(2, '0');

/** `2026-01-15`, `2026/1/15`, `15/1/2026`, `15-1-2026`, `15.1.2026`: the day before the month. */
function civilDateOf(text: string): { date: string } | { problem: CellProblemCode } {
  const ymd = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(text);
  const dmy = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(text);
  const [y, m, d] = ymd ? ymd.slice(1) : dmy ? dmy.slice(1).reverse() : [];
  if (!y || !m || !d) return { problem: 'NOT_A_DATE' };
  if (Number(y) >= 1300 && Number(y) < 1600) return { problem: 'HIJRI_DATE' };
  const date = `${y}-${two(m)}-${two(d)}`;
  return isCivilDate(date) ? { date } : { problem: 'NOT_A_DATE' };
}

/** A day kept as Excel's number, in a column never given a date format. */
const dayNumber = (n: number) =>
  n >= 18_264 && n < 73_051 ? new Date(Math.round((n - 25_569) * DAY)) : null;

/**
 * Reads one cell as its field: the value the API takes, or what is wrong with it. Text is cleaned
 * (`cleanText`), Arabic digits read as Latin (`latinNumeric`), amounts become halalas, dates
 * `YYYY-MM-DD`, instants ISO UTC, mobiles `+966…`, a fixed list its value from its label or its
 * value. An empty cell is null (`REQUIRED` when the field needs one; a required yes/no is no). A
 * `ref` gives the text: its record is the app's to find.
 */
export function readCell(field: SheetField, cell: SheetCell | undefined): CellResult {
  const text = cellText(cell);
  if (text === '') {
    if (!field.required) return ok(null);
    return field.kind === 'boolean' ? ok(false) : bad('REQUIRED');
  }
  switch (field.kind) {
    case 'string':
    case 'text':
    case 'ref':
      return ok(text);
    case 'int': {
      const digits = latinNumeric(text).replace(/[,\s]/g, '');
      if (!/^-?\d+(\.0+)?$/.test(digits)) return bad('NOT_A_NUMBER');
      const n = Number(digits);
      if (Math.abs(n) > MAX_INT) return bad(n > 0 ? 'TOO_LARGE' : 'TOO_SMALL');
      return ok(n === 0 ? 0 : n);
    }
    case 'money': {
      // A formula's 149.50000000000003 is 149.50.
      if (typeof cell === 'number') {
        const halalas = Math.round(cell * 100);
        if (!Number.isSafeInteger(halalas) || Math.abs(cell * 100 - halalas) > 1e-4)
          return bad('NOT_AN_AMOUNT');
        return ok(halalas === 0 ? 0 : halalas);
      }
      const halalas = toHalalas(latinNumeric(text.replace(CURRENCY, '').trim()));
      return halalas === null ? bad('NOT_AN_AMOUNT') : ok(halalas);
    }
    case 'boolean': {
      for (const word of [latinNumeric(text).toLowerCase(), searchKey(text)]) {
        if (YES.has(word)) return ok(true);
        if (NO.has(word)) return ok(false);
      }
      return bad('NOT_YES_OR_NO');
    }
    case 'date': {
      if (cell instanceof Date) return ok(cell.toISOString().slice(0, 10));
      if (typeof cell === 'number') {
        const day = dayNumber(cell);
        return day ? ok(day.toISOString().slice(0, 10)) : bad('NOT_A_DATE');
      }
      const typed = latinNumeric(text);
      // An instant (another program's export): its day in Riyadh.
      if (/^\d{4}-\d{2}-\d{2}T.*(Z|[+-]\d{2}:?\d{2})$/.test(typed)) {
        const at = new Date(typed);
        return Number.isNaN(at.getTime()) ? bad('NOT_A_DATE') : ok(toBusinessParts(at).date);
      }
      const read = civilDateOf(typed.replace(/[ T]+0?0:00(:00)?$/, ''));
      return 'date' in read ? ok(read.date) : bad(read.problem);
    }
    case 'datetime': {
      const at = cell instanceof Date ? cell : typeof cell === 'number' ? dayNumber(cell) : null;
      if (at) {
        const iso = at.toISOString();
        return ok(businessInstant(iso.slice(0, 10), iso.slice(11, 16)));
      }
      const typed = latinNumeric(text);
      if (/^\d{4}-\d{2}-\d{2}T.*(Z|[+-]\d{2}:?\d{2})$/.test(typed)) {
        const instant = new Date(typed);
        return Number.isNaN(instant.getTime()) ? bad('NOT_A_DATE') : ok(instant.toISOString());
      }
      const m = /^(\S+?)(?:[ T]+(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?)?$/.exec(typed);
      const read = civilDateOf(m?.[1] ?? '');
      if (!('date' in read)) return bad(read.problem);
      const [hour, minute] = [m?.[2] ?? '0', m?.[3] ?? '00'];
      if (Number(hour) > 23 || Number(minute) > 59) return bad('NOT_A_DATE');
      return ok(businessInstant(read.date, `${two(hour)}:${minute}`));
    }
    case 'uuid': {
      const id = text.toLowerCase();
      return UUID.test(id) ? ok(id) : bad('NOT_AN_ID');
    }
    case 'mobile': {
      const mobile = normalizeSaudiMobile(text);
      return mobile ? ok(mobile) : bad('NOT_A_MOBILE');
    }
    case 'enum': {
      const known = valuesByName(field);
      const found = known.get(text) ?? known.get(searchKey(text));
      return found === undefined ? bad('NOT_ONE_OF') : ok(found);
    }
  }
}

const VALUES = new WeakMap<SheetField, Map<string, string>>();

/** A fixed list's values by every way they are written, worked out once: a file asks a million times. */
function valuesByName(field: SheetField): Map<string, string> {
  let known = VALUES.get(field);
  if (!known) {
    known = new Map();
    for (const v of field.values ?? [])
      for (const name of [v.value, v.label.ar, v.label.en])
        for (const key of [name, searchKey(name)]) if (!known.has(key)) known.set(key, v.value);
    VALUES.set(field, known);
  }
  return known;
}

/** Whether a text is a record's id, for a `ref` column that holds one. */
export const isRecordId = (text: string): boolean => UUID.test(text.toLowerCase());

/** `dueDate` → `due date` */
const words = (name: string) =>
  name
    .replace(/Id$/, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .toLowerCase();

/** A header as it is compared: spellings meeting, the template's `*` gone. */
const headerKey = (header: string) => searchKey(header.replace(/\*/g, ' '));

/**
 * Which column of the file each field is (its index), by the field's Arabic or English header or
 * its name, however they are spelled. A field no column matches is left out; a column goes to one
 * field.
 */
export function matchColumns(
  headers: readonly string[],
  fields: readonly SheetField[],
): Record<string, number> {
  const out: Record<string, number> = {};
  const taken = new Set<number>();
  const keys = headers.map(headerKey);
  for (const names of [
    (f: SheetField) => [f.label.ar, f.label.en],
    (f: SheetField) => [f.name, words(f.name)],
  ])
    for (const field of fields) {
      if (out[field.name] !== undefined) continue;
      const wanted = new Set(names(field).map(headerKey));
      const at = keys.findIndex((k, i) => k !== '' && !taken.has(i) && wanted.has(k));
      if (at < 0) continue;
      out[field.name] = at;
      taken.add(at);
    }
  return out;
}

// ── Writing ───────────────────────────────────────────────────────────────────

export type SheetFormat = 'csv' | 'xlsx';

/** What a download of each format is called and typed as. */
export const SHEET_FILES: Readonly<Record<SheetFormat, { extension: string; mime: string }>> = {
  csv: { extension: 'csv', mime: 'text/csv; charset=utf-8' },
  xlsx: {
    extension: 'xlsx',
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  },
};

const FORMATS: Partial<Record<SheetFieldKind, CellFormat>> = {
  string: 'text',
  text: 'text',
  uuid: 'text',
  mobile: 'text',
  ref: 'text',
  int: 'integer',
  money: 'money',
  date: 'date',
  datetime: 'datetime',
};

const WIDTHS: Partial<Record<SheetFieldKind, number>> = { text: 40, uuid: 38, datetime: 18 };

/** A value as text; what is neither text nor a number (a list, an object) as JSON. */
const asText = (value: unknown): string =>
  typeof value === 'string'
    ? value
    : typeof value === 'number' || typeof value === 'bigint' || typeof value === 'boolean'
      ? String(value)
      : JSON.stringify(value);

/** A field's value as a cell: what `readCell` reads back as the same value. */
function writeCell(field: SheetField, value: unknown, format: SheetFormat, locale: Locale) {
  if (value === null || value === undefined) return null;
  switch (field.kind) {
    case 'money':
      return format === 'xlsx' ? Number(value) / 100 : toDecimalString(Number(value));
    case 'int':
      return Number(value);
    case 'boolean':
      return YES_NO[locale][value ? 0 : 1];
    case 'date': {
      const date = value instanceof Date ? value.toISOString().slice(0, 10) : asText(value);
      return format === 'xlsx' ? new Date(`${date}T00:00:00Z`) : date;
    }
    case 'datetime': {
      const at = toBusinessParts(value as Date | string);
      return format === 'xlsx' ? new Date(`${at.date}T${at.time}:00Z`) : `${at.date} ${at.time}`;
    }
    case 'mobile':
      return formatSaudiMobile(asText(value)).replace(/\s/g, '');
    case 'enum':
      return field.values?.find((v) => v.value === value)?.label[locale] ?? asText(value);
    default:
      return asText(value);
  }
}

/** A field's value as a person reads it: «نعم», `149.50`, «مسودة». */
export function fieldText(field: SheetField, value: unknown, locale: Locale): string {
  return String(writeCell(field, value, 'csv', locale) ?? '');
}

export interface SheetExport {
  format: SheetFormat;
  /** The sheet's name (Excel): «الفواتير». */
  name: string;
  fields: readonly SheetField[];
  /** Records by their fields' names; a `ref` field holds the record's name. */
  rows:
    Iterable<Readonly<Record<string, unknown>>> | AsyncIterable<Readonly<Record<string, unknown>>>;
  locale: Locale;
}

/**
 * Records as a CSV or Excel file, in pieces, as they are read: an export of any length. Headers,
 * yes/no and fixed lists in the person's language, amounts in riyals, times in Riyadh. The file
 * imports back as it is.
 */
export function sheetChunks({ format, name, fields, rows, locale }: SheetExport) {
  const row = (r: Readonly<Record<string, unknown>>): WrittenCell[] =>
    fields.map((f) => writeCell(f, r[f.name], format, locale));
  if (format === 'csv')
    return csvChunks(
      rows,
      fields.map((f) => ({
        header: f.label[locale],
        value: (r: Readonly<Record<string, unknown>>) => writeCell(f, r[f.name], 'csv', locale),
      })),
    );
  async function* cells() {
    for await (const r of rows) yield row(r);
  }
  return workbookChunks([
    {
      name,
      columns: fields.map((f) => ({
        header: f.label[locale],
        format: FORMATS[f.kind],
        width: WIDTHS[f.kind] ?? Math.max(14, f.label[locale].length + 4),
      })),
      rows: cells(),
      rtl: locale === 'ar',
    },
  ]);
}
