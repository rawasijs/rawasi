import { normalizeDigits } from '@rawasi/shared';
import type { LookupRow } from '@starter/api-types';

/** What can be wrong with a field before the API sees it: a key of the copy. */
export type FormErrorKey =
  'common.required' | 'common.invalidNumber' | 'common.invalidAmount' | 'common.invalidDate';

/** A form's errors, field by field. */
export type FormErrors<V> = Partial<Record<keyof V, FormErrorKey>>;

/**
 * A whole number typed with any digits (Arabic ones too), or pasted with its thousands set apart
 * (`36,642`), or null when it is not one.
 */
export function parseWhole(text: string): number | null {
  const t = normalizeDigits(text.trim());
  return /^-?(\d+|\d{1,3}([,٬]\d{3})+)$/.test(t) ? Number(t.replace(/[,٬]/g, '')) : null;
}

/** A civil date as a date input gives it: `YYYY-MM-DD`, a day that exists. */
export function isCivilDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const d = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === text;
}

/** An instant as a date-and-time input shows it (`YYYY-MM-DDTHH:mm`, this device's time). */
export function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** What a date-and-time input holds, as an ISO instant, or null when it is not one. */
export function fromLocalInput(text: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(text.trim())) return null;
  const d = new Date(text.trim());
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** What a picker shows for a row: its name property (`label`, `name`…), when it is text. */
export function pickLabel(row: LookupRow, key: string): string {
  const value = row[key];
  return typeof value === 'string' ? value : '';
}
