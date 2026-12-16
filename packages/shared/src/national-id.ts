import { normalizeDigits } from './digits';

/** Whose number it is: the first digit is 1 for a citizen and 2 for a resident (the Iqama). */
export type SaudiIdKind = 'citizen' | 'resident';

const KIND_BY_FIRST_DIGIT: Readonly<Record<string, SaudiIdKind>> = {
  '1': 'citizen',
  '2': 'resident',
};

/** The last digit checks the other nine: Luhn over all ten, doubling the 1st, 3rd, 5th… digit. */
function checkDigitHolds(id: string): boolean {
  let sum = 0;
  for (let i = 0; i < id.length; i++) {
    const digit = Number(id[i]);
    const value = i % 2 === 0 ? digit * 2 : digit;
    sum += value > 9 ? value - 9 : value;
  }
  return sum % 10 === 0;
}

/**
 * A Saudi national ID or Iqama number as people type it (spaces, dashes, Arabic-Indic digits) →
 * its ten Latin digits, or null when it is not one: ten digits, the first 1 (a citizen) or 2 (a
 * resident), the last a check digit over the other nine.
 */
export function normalizeSaudiId(input: string | null | undefined): string | null {
  if (!input) return null;
  const id = normalizeDigits(input).replace(/[\s-]/g, '');
  if (!/^[12]\d{9}$/.test(id)) return null;
  return checkDigitHolds(id) ? id : null;
}

/** Whether `input` is a Saudi national ID or Iqama number; with `kind`, only that one. */
export function isSaudiId(input: string | null | undefined, kind?: SaudiIdKind): boolean {
  const id = normalizeSaudiId(input);
  return id !== null && (kind === undefined || KIND_BY_FIRST_DIGIT[id.charAt(0)] === kind);
}

/** `citizen` for a national ID, `resident` for an Iqama number, null for anything else. */
export function saudiIdKind(input: string | null | undefined): SaudiIdKind | null {
  const id = normalizeSaudiId(input);
  return id ? (KIND_BY_FIRST_DIGIT[id.charAt(0)] ?? null) : null;
}
