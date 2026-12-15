/**
 * Digits after the point in a currency, from the runtime's currency data: 2 for SAR, 3 for KWD,
 * 0 for JPY; 2 for a code it does not know.
 */
export function minorDigits(currency: string): number {
  try {
    return (
      new Intl.NumberFormat('en', {
        style: 'currency',
        currency: currency.trim().toUpperCase(),
      }).resolvedOptions().maximumFractionDigits ?? 2
    );
  } catch {
    return 2;
  }
}

/** One major unit in minor units: 100 for SAR, 1000 for KWD. */
export function majorUnit(currency: string): number {
  return 10 ** minorDigits(currency);
}

/**
 * Minor units → the decimal text a provider takes, in the currency's scale: `22450` SAR →
 * `"224.50"`, `1250` KWD → `"1.250"`. On the digits, never through a float.
 */
export function toDecimalAmount(minor: number, currency: string): string {
  if (!Number.isSafeInteger(minor)) {
    throw new RangeError(`Amounts are whole minor units (halalas), got ${minor}`);
  }
  const digits = minorDigits(currency);
  const sign = minor < 0 ? '-' : '';
  const abs = Math.abs(minor);
  if (digits === 0) return `${sign}${abs}`;
  const scale = 10 ** digits;
  return `${sign}${Math.trunc(abs / scale)}.${String(abs % scale).padStart(digits, '0')}`;
}

/**
 * A provider's decimal → minor units, without floats: `"224.5"` SAR → `22450`. Undefined for
 * anything that is not a plain amount, or has more decimals than the currency.
 */
export function fromDecimalAmount(value: unknown, currency: string): number | undefined {
  const text = typeof value === 'number' || typeof value === 'string' ? String(value).trim() : '';
  const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(text);
  if (!m) return undefined;
  const digits = minorDigits(currency);
  const fraction = m[3] ?? '';
  if (fraction.length > digits) return undefined;
  const minor = Number(m[2]) * 10 ** digits + Number(fraction.padEnd(digits, '0') || '0');
  if (!Number.isSafeInteger(minor)) return undefined;
  return m[1] && minor !== 0 ? -minor : minor;
}
