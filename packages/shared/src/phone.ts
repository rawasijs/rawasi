import { normalizeDigits } from './digits';

/**
 * A Saudi mobile number in any of the ways people type it (0551234567, 551234567,
 * 966551234567, +966 55 123 4567, 00966551234567, Arabic-Indic digits) → E.164 `+966551234567`.
 * Null when it is not a Saudi mobile (they start with 5 and have 9 digits after the country code).
 */
export function normalizeSaudiMobile(input: string | null | undefined): string | null {
  if (!input) return null;
  let digits = normalizeDigits(input).replace(/[\s\-().]/g, '');
  if (digits.startsWith('+')) digits = digits.slice(1);
  else if (digits.startsWith('00')) digits = digits.slice(2);
  if (!/^\d+$/.test(digits)) return null;
  if (digits.startsWith('966')) digits = digits.slice(3);
  if (digits.startsWith('0')) digits = digits.slice(1);
  return /^5\d{8}$/.test(digits) ? `+966${digits}` : null;
}

/**
 * A phone number from any country, as people type it → E.164: a Saudi mobile in any of its local
 * forms (`0551234567` → `+966551234567`), or any number that says its country (`+971 50 123 4567`,
 * `00971501234567` → `+971501234567`). Null for the rest: a local number of another country does not
 * say which one, and a Saudi one with a digit missing reaches no one.
 */
export function normalizePhone(input: string | null | undefined): string | null {
  const saudi = normalizeSaudiMobile(input);
  if (saudi || !input) return saudi;
  const typed = normalizeDigits(input).replace(/[\s\-().]/g, '');
  const digits = /^(?:\+|00)([1-9]\d{7,14})$/.exec(typed)?.[1];
  if (!digits) return null;
  return digits.startsWith('966') && !/^966[1-9]\d{8}$/.test(digits) ? null : `+${digits}`;
}

export function isSaudiMobile(input: string | null | undefined): boolean {
  return normalizeSaudiMobile(input) !== null;
}

/**
 * The digits to look for in stored `+9665…` numbers when someone searches with part of a mobile
 * (`0551`, `+966 55 12`, `٠٥٥١`): what comes after the country code and the leading zero.
 * Null when the text is not part of a number (it has letters) or leaves fewer than three digits,
 * so searching a name never matches every number.
 */
export function mobileSearchDigits(input: string | null | undefined): string | null {
  if (!input) return null;
  let digits = normalizeDigits(input).replace(/[\s\-().]/g, '');
  if (digits.startsWith('+')) digits = digits.slice(1);
  else if (digits.startsWith('00')) digits = digits.slice(2);
  if (!/^\d+$/.test(digits)) return null;
  if (digits.startsWith('966')) digits = digits.slice(3);
  if (digits.startsWith('0')) digits = digits.slice(1);
  return digits.length >= 3 ? digits : null;
}

/** `+966551234567` → `055 123 4567`, how people read it locally. Anything else is returned as it is. */
export function formatSaudiMobile(e164: string): string {
  const m = /^\+966(5\d)(\d{3})(\d{4})$/.exec(e164);
  return m ? `0${m[1]} ${m[2]} ${m[3]}` : e164;
}

/**
 * The `wa.me` number for a WhatsApp link: digits only, no plus. A Saudi mobile, or a number of
 * another country written with its code; null for the rest (a Saudi landline, a digit missing).
 */
export function whatsappNumber(input: string | null | undefined): string | null {
  const phone = normalizePhone(input);
  return phone && (isSaudiMobile(phone) || !phone.startsWith('+966')) ? phone.slice(1) : null;
}
