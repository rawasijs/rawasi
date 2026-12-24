import type { AuditEntry } from '@starter/api-types';

/** The fields a record is called by, the first it has. */
const NAMED_BY = ['name', 'nameAr', 'title', 'titleAr', 'number', 'subject', 'email'] as const;

/** What the record is called, where the entry holds it: in its words, or as it was made or deleted. */
export function recordName({ description, snapshot }: AuditEntry): string | null {
  if (description) return description;
  for (const field of NAMED_BY) {
    const value = snapshot?.[field];
    if (typeof value === 'string' && value) return value;
  }
  return null;
}

/** A value as a person reads it in a change: text as it is, the rest as JSON, empty as —. */
export function shownValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return JSON.stringify(value);
}
