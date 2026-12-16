import { normalizeDigits } from './digits';

/** SA, two check digits, a two-digit bank code and 18 characters of account: 24 in all. */
const SAUDI_IBAN = /^SA\d{4}[0-9A-Z]{18}$/;

/** ISO 13616: the first four characters moved to the end, letters as 10–35, the whole mod 97 is 1. */
function checkDigitsHold(iban: string): boolean {
  let remainder = 0;
  for (const char of `${iban.slice(4)}${iban.slice(0, 4)}`) {
    const value = Number.parseInt(char, 36);
    remainder = (remainder * (value > 9 ? 100 : 10) + value) % 97;
  }
  return remainder === 1;
}

/**
 * A Saudi IBAN as people type it (spaces, dashes, lower case, Arabic-Indic digits) →
 * `SA0380000000608010167519`, or null when it is not one: 24 characters, SA, check digits that
 * hold, a two-digit bank code and 18 characters of account number.
 */
export function normalizeSaudiIban(input: string | null | undefined): string | null {
  if (!input) return null;
  const iban = normalizeDigits(input).replace(/[\s-]/g, '').toUpperCase();
  return SAUDI_IBAN.test(iban) && checkDigitsHold(iban) ? iban : null;
}

export function isSaudiIban(input: string | null | undefined): boolean {
  return normalizeSaudiIban(input) !== null;
}

/**
 * `SA03 8000 0000 6080 1016 7519`: in groups of four, how banks print it. Anything that is not a
 * Saudi IBAN is returned as it is.
 */
export function formatSaudiIban(input: string): string {
  const iban = normalizeSaudiIban(input);
  return iban ? iban.replace(/(.{4})(?!$)/g, '$1 ') : input;
}
