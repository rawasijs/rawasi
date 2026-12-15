/** One field that changed. */
export interface FieldChange {
  field: string;
  from: unknown;
  to: unknown;
}

export interface DiffOptions {
  /** Fields never compared (timestamps, versions, computed values). */
  ignore?: readonly string[];
  /** Fields whose values are hidden: the change is recorded, the values are not. */
  redact?: readonly string[];
}

/** Fields whose values never reach a log, whatever the project passes. */
export const ALWAYS_REDACTED = [
  'password',
  'passwordHash',
  'secret',
  'token',
  'accessToken',
  'refreshToken',
  'apiKey',
  'totpSecret',
  'otp',
] as const;

export const REDACTED = '[redacted]';

const DEFAULT_IGNORED = ['updatedAt', 'updated_at', 'version'];

function normalize(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'bigint') return value.toString();
  if (
    value &&
    typeof value === 'object' &&
    'toJSON' in value &&
    typeof value.toJSON === 'function'
  ) {
    return (value as { toJSON: () => unknown }).toJSON();
  }
  return value;
}

function same(a: unknown, b: unknown): boolean {
  const x = normalize(a);
  const y = normalize(b);
  if (x === y) return true;
  if (x === null || y === null || typeof x !== 'object' || typeof y !== 'object') return false;
  return JSON.stringify(x) === JSON.stringify(y);
}

function isRedacted(field: string, extra: readonly string[]): boolean {
  const lower = field.toLowerCase();
  return (
    extra.includes(field) ||
    ALWAYS_REDACTED.some((f) => lower === f.toLowerCase() || lower.endsWith(f.toLowerCase()))
  );
}

/**
 * The fields that differ between two plain snapshots of a row (no relations). A field present
 * on one side only counts as a change to or from `null`. Values of secret and redacted fields
 * are replaced, so a log never holds a password, a token or personal data it should not.
 */
export function diffChanges(
  before: Record<string, unknown> | null | undefined,
  after: Record<string, unknown> | null | undefined,
  options: DiffOptions = {},
): FieldChange[] {
  const ignore = new Set([...DEFAULT_IGNORED, ...(options.ignore ?? [])]);
  const redact = options.redact ?? [];
  const fields = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]);
  const changes: FieldChange[] = [];
  for (const field of [...fields].sort()) {
    if (ignore.has(field)) continue;
    const from = before?.[field] ?? null;
    const to = after?.[field] ?? null;
    if (same(from, to)) continue;
    changes.push(
      isRedacted(field, redact)
        ? { field, from: REDACTED, to: REDACTED }
        : { field, from: normalize(from), to: normalize(to) },
    );
  }
  return changes;
}

/** A snapshot with secret and redacted fields hidden, for a create or delete entry. */
export function redactSnapshot(
  row: Record<string, unknown>,
  options: Pick<DiffOptions, 'redact' | 'ignore'> = {},
): Record<string, unknown> {
  const ignore = new Set(options.ignore ?? []);
  return Object.fromEntries(
    Object.entries(row)
      .filter(([k]) => !ignore.has(k))
      .map(([k, v]) => [k, isRedacted(k, options.redact ?? []) ? REDACTED : normalize(v)]),
  );
}
