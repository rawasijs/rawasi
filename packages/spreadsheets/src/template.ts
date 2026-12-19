import type { Locale } from '@rawasi/shared';
import type { SheetField } from './fields';
import { CELL_PROBLEMS } from './problems';
import { columnLetters, sheetName, workbookChunks, type WrittenCell } from './xlsx-write';

const WORDS = {
  ar: {
    guide: 'الشرح',
    lists: 'القوائم',
    column: 'العمود',
    required: 'مطلوب؟',
    accepts: 'ماذا تكتب فيه',
    example: 'مثال',
    yes: 'نعم',
    no: 'لا',
    kinds: {
      string: 'نص قصير',
      text: 'نص',
      int: CELL_PROBLEMS.NOT_A_NUMBER.ar,
      money: 'المبلغ بالريال',
      boolean: CELL_PROBLEMS.NOT_YES_OR_NO.ar,
      date: CELL_PROBLEMS.NOT_A_DATE.ar,
      datetime: 'التاريخ والوقت بتوقيت الرياض',
      uuid: 'معرّف السجل',
      mobile: 'رقم جوال سعودي بأي صيغة',
      enum: 'اختر من القائمة',
      ref: 'اسم السجل كما هو في النظام',
    },
    sample: 'نص',
  },
  en: {
    guide: 'Guide',
    lists: 'Lists',
    column: 'Column',
    required: 'Required?',
    accepts: 'What to write',
    example: 'Example',
    yes: 'Yes',
    no: 'No',
    kinds: {
      string: 'Short text',
      text: 'Text',
      int: CELL_PROBLEMS.NOT_A_NUMBER.en,
      money: 'The amount in riyals',
      boolean: CELL_PROBLEMS.NOT_YES_OR_NO.en,
      date: CELL_PROBLEMS.NOT_A_DATE.en,
      datetime: 'Date and time in Riyadh',
      uuid: 'The record’s id',
      mobile: 'A Saudi mobile, written any way',
      enum: 'Pick from the list',
      ref: 'The record’s name as it is in the app',
    },
    sample: 'Text',
  },
} as const;

function example(f: SheetField, locale: Locale): string {
  switch (f.kind) {
    case 'int':
      return '3';
    case 'money':
      return '149.50';
    case 'boolean':
      return WORDS[locale].yes;
    case 'date':
      return '2026-01-15';
    case 'datetime':
      return '2026-01-15 09:30';
    case 'uuid':
      return '7d2c1a40-3e8b-4f6a-9c1d-2b5e8f0a1c33';
    case 'mobile':
      return '0551234567';
    case 'enum':
      return f.values?.[0]?.label[locale] ?? '';
    default:
      return `${f.label[locale]} 1`;
  }
}

/**
 * An empty workbook to fill in: the fields as columns (`*` after a required one), fixed lists and
 * yes/no picked from a list in the cell, mobiles and codes kept as text. A second sheet says what
 * each column takes, with an example: kept apart, so it is never imported by mistake.
 */
export function templateChunks(
  name: string,
  fields: readonly SheetField[],
  locale: Locale,
): AsyncGenerator<Uint8Array> {
  const w = WORDS[locale];
  const rtl = locale === 'ar';
  const picked = fields.flatMap((f, column) => {
    const values =
      f.kind === 'boolean'
        ? [w.yes, w.no]
        : f.kind === 'enum'
          ? (f.values ?? []).map((v) => v.label[locale])
          : [];
    return values.length ? [{ column, header: f.label[locale], values }] : [];
  });
  const longest = Math.max(0, ...picked.map((p) => p.values.length));
  return workbookChunks([
    {
      name,
      columns: fields.map((f) => ({
        header: `${f.label[locale]}${f.required && f.kind !== 'boolean' ? ' *' : ''}`,
        width: Math.max(16, f.label[locale].length + 6),
        format:
          f.kind === 'money'
            ? 'money'
            : f.kind === 'date'
              ? 'date'
              : f.kind === 'datetime'
                ? 'datetime'
                : f.kind === 'int'
                  ? 'integer'
                  : 'text',
      })),
      rows: [],
      rtl,
      lists: picked.map((p, i) => ({
        column: p.column,
        from: `'${sheetName(w.lists)}'!$${columnLetters(i)}$2:$${columnLetters(i)}$${p.values.length + 1}`,
      })),
    },
    {
      name: w.guide,
      columns: [
        { header: w.column, width: 24 },
        { header: w.required, width: 12 },
        { header: w.accepts, width: 48 },
        { header: w.example, width: 28 },
      ],
      rows: fields.map((f): WrittenCell[] => [
        f.label[locale],
        f.required && f.kind !== 'boolean' ? w.yes : w.no,
        w.kinds[f.kind],
        example(f, locale),
      ]),
      rtl,
    },
    ...(picked.length
      ? [
          {
            name: w.lists,
            columns: picked.map((p) => ({ header: p.header })),
            rows: Array.from({ length: longest }, (_, i): WrittenCell[] =>
              picked.map((p) => p.values[i] ?? null),
            ),
            rtl,
            hidden: true,
          },
        ]
      : []),
  ]);
}
