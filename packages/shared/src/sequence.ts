/**
 * A document number a person reads: `INV-2026-000123`. The number itself comes from an atomic
 * counter in the database (one per prefix and year), never from counting rows.
 */
export function formatSequence(
  prefix: string,
  n: number,
  options: { year?: number; pad?: number } = {},
): string {
  if (!Number.isSafeInteger(n) || n < 1) throw new Error('Sequence numbers start at 1');
  const num = String(n).padStart(options.pad ?? 6, '0');
  return [prefix, options.year, num].filter((p) => p !== undefined && p !== '').join('-');
}
