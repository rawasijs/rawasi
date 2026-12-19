import type { Locale } from '@rawasi/shared';

/** What is wrong with one cell, by code: the same in the API, the errors file and the screens. */
export const CELL_PROBLEMS = {
  REQUIRED: { ar: 'مطلوب', en: 'Required' },
  NOT_A_NUMBER: { ar: 'اكتب رقمًا صحيحًا بدون كسور', en: 'Must be a whole number' },
  NOT_AN_AMOUNT: { ar: 'اكتب مبلغًا مثل 149.50', en: 'Must be an amount, like 149.50' },
  NOT_A_DATE: {
    // With slashes: between Arabic words, a date with hyphens shows its parts turned around.
    ar: 'اكتب التاريخ هكذا: 2026/01/15 أو 15/01/2026',
    en: 'Must be a date: 2026-01-15 or 15/01/2026',
  },
  HIJRI_DATE: { ar: 'تاريخ هجري: اكتبه بالميلادي', en: 'A Hijri date: write it in Gregorian' },
  NOT_YES_OR_NO: { ar: 'اكتب «نعم» أو «لا»', en: 'Must be yes or no' },
  NOT_ONE_OF: { ar: 'القيم المقبولة: {{values}}', en: 'Must be one of: {{values}}' },
  NOT_A_MOBILE: { ar: 'رقم جوال سعودي غير صحيح', en: 'Not a Saudi mobile' },
  NOT_AN_ID: { ar: 'معرّف غير صحيح', en: 'Not an id' },
  NOT_FOUND: { ar: 'لا يوجد سجل بهذا الاسم', en: 'No record has this name' },
  MORE_THAN_ONE: {
    ar: 'أكثر من سجل بهذا الاسم: اكتب معرّفه',
    en: 'More than one record has this name: write its id',
  },
  TOO_LONG: { ar: 'النص أطول من المسموح', en: 'Too long' },
  TOO_SHORT: { ar: 'النص أقصر من المسموح', en: 'Too short' },
  TOO_SMALL: { ar: 'الرقم أصغر من المسموح', en: 'Too small' },
  TOO_LARGE: { ar: 'الرقم أكبر من المسموح', en: 'Too large' },
  INVALID: { ar: 'قيمة غير مقبولة', en: 'Not accepted' },
} as const satisfies Record<string, Record<Locale, string>>;
export type CellProblemCode = keyof typeof CELL_PROBLEMS;

/** A problem in words; a fixed list's `field` says which values it takes. */
export function cellProblemText(
  code: CellProblemCode,
  locale: Locale,
  field?: { values?: readonly { label: Record<Locale, string> }[] },
): string {
  const text: string = CELL_PROBLEMS[code][locale];
  const values = (field?.values ?? []).map((v) => v.label[locale]);
  return text.replace('{{values}}', values.join(locale === 'ar' ? '، ' : ', '));
}

/** A class-validator rule's problem: an import checks its rows by the same DTO as the API's form. */
const RULES: Readonly<Record<string, CellProblemCode>> = {
  isDefined: 'REQUIRED',
  isNotEmpty: 'REQUIRED',
  minLength: 'TOO_SHORT',
  maxLength: 'TOO_LONG',
  min: 'TOO_SMALL',
  isPositive: 'TOO_SMALL',
  max: 'TOO_LARGE',
  isInt: 'NOT_A_NUMBER',
  isUuid: 'NOT_AN_ID',
  isDate: 'NOT_A_DATE',
  isIso8601: 'NOT_A_DATE',
  isBoolean: 'NOT_YES_OR_NO',
  isSaudiMobile: 'NOT_A_MOBILE',
};

/** The problem a failed validation rule is (`maxLength` → `TOO_LONG`); `INVALID` for one it does not know. */
export const problemOfRule = (rule: string): CellProblemCode => RULES[rule] ?? 'INVALID';
