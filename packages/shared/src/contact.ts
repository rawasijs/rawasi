import { normalizeArabic } from './arabic';
import { normalizeSaudiMobile } from './phone';

/** Trimmed and lower-cased; null when it is not an email address. */
export function normalizeEmail(input: string | null | undefined): string | null {
  const v = (input ?? '').trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? v : null;
}

/**
 * The keys a contact is matched on, to find duplicates before creating one (CRM, customers,
 * leads): the normalized mobile, the email, and the normalized name with the city.
 */
export function contactMatchKeys(c: {
  phone?: string | null;
  email?: string | null;
  name?: string | null;
  city?: string | null;
}): string[] {
  const keys: string[] = [];
  const phone = normalizeSaudiMobile(c.phone);
  if (phone) keys.push(`phone:${phone}`);
  const email = normalizeEmail(c.email);
  if (email) keys.push(`email:${email}`);
  if (c.name?.trim() && c.city?.trim())
    keys.push(`name:${normalizeArabic(c.name)}|${normalizeArabic(c.city)}`);
  return keys;
}
