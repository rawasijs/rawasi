import { INTL_LOCALES, type Locale } from './locale';
import { EMPTY_VALUE } from './format';
import { normalizeDigits } from './digits';

/**
 * Money is an integer number of halalas (1 SAR = 100 halalas). Never a float in a calculation,
 * never divided by 100 outside this module. Amounts shown to people are VAT-inclusive.
 */
export type Halalas = number;

export const DEFAULT_CURRENCY = 'SAR';
export const HALALAS_PER_SAR = 100;
/** Saudi VAT, in basis points (15%). */
export const VAT_RATE_BPS = 1500;

export function isHalalas(value: unknown): value is Halalas {
  return typeof value === 'number' && Number.isSafeInteger(value);
}

/**
 * A decimal amount in SAR (from a form, a CSV, a Prisma `Decimal` string, `149.5`) → halalas.
 * Parsed as text, so 1.005 does not turn into 100.4999. Returns null when it is not an amount
 * or has more than two decimals.
 */
export function toHalalas(sar: number | string): Halalas | null {
  const text = normalizeDigits(String(sar))
    .trim()
    .replace(/[,٬\s]/g, '')
    .replace('٫', '.');
  const m = /^(-)?(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!m) return null;
  const whole = Number(m[2]) * HALALAS_PER_SAR;
  const fraction = Number((m[3] ?? '').padEnd(2, '0'));
  const value = whole + fraction;
  if (!Number.isSafeInteger(value)) return null;
  return m[1] ? -value : value;
}

/**
 * Halalas → the decimal text a database or partner API keeps (`"149.50"`): Postgres `numeric`,
 * Prisma `Decimal`, a connector's money field.
 */
export function toDecimalString(halalas: Halalas): string {
  assertHalalas(halalas);
  const sign = halalas < 0 ? '-' : '';
  const abs = Math.abs(halalas);
  const whole = Math.trunc(abs / HALALAS_PER_SAR);
  const fraction = String(abs % HALALAS_PER_SAR).padStart(2, '0');
  return `${sign}${whole}.${fraction}`;
}

/** Halalas → SAR as a number, for a chart axis or a third-party API that insists. Never for sums. */
export function toSar(halalas: Halalas): number {
  return halalas / HALALAS_PER_SAR;
}

export function sumHalalas(values: readonly Halalas[]): Halalas {
  return values.reduce((sum, v) => {
    assertHalalas(v);
    return sum + v;
  }, 0);
}

/** The VAT contained within a VAT-inclusive total (never added on top at display time). */
export function vatOf(inclusive: Halalas, rateBps: number = VAT_RATE_BPS): Halalas {
  assertHalalas(inclusive);
  return Math.round(inclusive - (inclusive * 10_000) / (10_000 + rateBps));
}

/** A net price made VAT-inclusive, once, where it enters the system. */
export function withVat(net: Halalas, rateBps: number = VAT_RATE_BPS): Halalas {
  assertHalalas(net);
  return Math.round((net * (10_000 + rateBps)) / 10_000);
}

/** `percentBps` of an amount (a discount, a commission), rounded half away from zero. */
export function percentOf(amount: Halalas, percentBps: number): Halalas {
  assertHalalas(amount);
  const raw = (amount * percentBps) / 10_000;
  return Math.sign(raw) * Math.round(Math.abs(raw));
}

/**
 * Splits an amount into parts proportional to `weights`, so the parts always add up to the
 * amount exactly (instalments, splitting a discount across lines). The leftover halalas go to
 * the largest remainders first.
 */
export function allocate(amount: Halalas, weights: readonly number[]): Halalas[] {
  assertHalalas(amount);
  const total = weights.reduce((s, w) => s + w, 0);
  if (weights.length === 0 || total <= 0 || weights.some((w) => w < 0)) {
    throw new RangeError('allocate: weights must be non-negative with a positive total');
  }
  const exact = weights.map((w) => (amount * w) / total);
  const parts = exact.map((x) => Math.trunc(x));
  let left = amount - parts.reduce((s, p) => s + p, 0);
  const order = exact
    .map((x, i) => ({ i, rest: Math.abs(x - Math.trunc(x)) }))
    .sort((a, b) => b.rest - a.rest || a.i - b.i);
  const step = Math.sign(left);
  for (let k = 0; left !== 0; k = (k + 1) % order.length) {
    parts[order[k]!.i]! += step;
    left -= step;
  }
  return parts;
}

export interface FormatMoneyOptions {
  currency?: string;
  /** false: the number only, for a column whose header already says SAR. */
  showCurrency?: boolean;
  /** true: drop `.00` from whole amounts. */
  trimWhole?: boolean;
}

/** Halalas → "149.50 ر.س." / "SAR 149.50", in the project's calendar and digits. */
export function formatMoney(
  halalas: Halalas | null | undefined,
  locale: Locale,
  options: FormatMoneyOptions = {},
): string {
  if (halalas === null || halalas === undefined || !isHalalas(halalas)) return EMPTY_VALUE;
  const { currency = DEFAULT_CURRENCY, showCurrency = true, trimWhole = false } = options;
  const whole = halalas % HALALAS_PER_SAR === 0;
  const digits = trimWhole && whole ? 0 : 2;
  return new Intl.NumberFormat(INTL_LOCALES[locale], {
    ...(showCurrency ? { style: 'currency', currency } : {}),
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(halalas / HALALAS_PER_SAR);
}

function assertHalalas(value: number): void {
  if (!isHalalas(value))
    throw new TypeError(`Money must be an integer number of halalas: ${String(value)}`);
}
