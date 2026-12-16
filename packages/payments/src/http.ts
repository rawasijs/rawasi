import { createHmac, timingSafeEqual } from 'node:crypto';
import { normalizeSaudiMobile, toBusinessParts } from '@rawasi/shared';
import { fromDecimalAmount } from './money';
import {
  PAYMENT_ERROR_CODES,
  PaymentError,
  type CreatePaymentInput,
  type PaymentCustomer,
  type PaymentErrorCode,
  type SavedCard,
  type WebhookHeaders,
} from './types';

/** How long a call to a provider may take before it counts as no answer. */
export const PAYMENT_TIMEOUT_MS = 15_000;

/** How a driver reaches its provider: a stand-in `fetch` for tests, and the time it waits. */
export interface Transport {
  fetch?: typeof fetch;
  timeoutMs?: number;
}

export interface CallOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  headers?: Record<string, string>;
  /** Sent as JSON. */
  json?: unknown;
  /** Sent as a form. */
  form?: URLSearchParams;
  /** What no answer means: unreachable (the default), or a refund that may have been made. */
  noAnswer?: PaymentErrorCode;
  /** What a 401 or 403 refused, for the message: `the access token`. */
  credentials?: string;
  /** The provider's own words in a body, for the message. Never a credential. */
  said?: (body: unknown) => string | undefined;
}

export interface Answer {
  status: number;
  ok: boolean;
  /** The parsed JSON, or null. */
  body: unknown;
}

/**
 * One call to a provider. No answer (network, time, 5xx) throws `noAnswer`; a busy provider (429)
 * and refused credentials (401, 403) throw what they mean, whatever was asked. Any other answer
 * comes back for the driver to read.
 */
export async function callProvider(
  provider: string,
  transport: Transport,
  url: string,
  options: CallOptions = {},
): Promise<Answer> {
  const noAnswer = options.noAnswer ?? PAYMENT_ERROR_CODES.PAYMENT_PROVIDER_UNREACHABLE;
  const body = options.json !== undefined ? JSON.stringify(options.json) : options.form?.toString();
  const type =
    options.json !== undefined
      ? 'application/json'
      : options.form
        ? 'application/x-www-form-urlencoded'
        : undefined;
  let res: Response;
  try {
    res = await (transport.fetch ?? fetch)(url, {
      method: options.method ?? (body === undefined ? 'GET' : 'POST'),
      headers: {
        accept: 'application/json',
        ...(type ? { 'content-type': type } : {}),
        ...options.headers,
      },
      body,
      signal: AbortSignal.timeout(transport.timeoutMs ?? PAYMENT_TIMEOUT_MS),
    });
  } catch (e) {
    const name = e instanceof Error ? e.name : '';
    throw new PaymentError(
      noAnswer,
      provider,
      name === 'TimeoutError' || name === 'AbortError' ? 'no answer in time' : 'unreachable',
    );
  }
  const text = await res.text().catch(() => '');
  let parsed: unknown;
  try {
    parsed = text ? (JSON.parse(text) as unknown) : null;
  } catch {
    parsed = null;
  }
  // Our own credentials refused: never read as what became of a payment.
  if (res.status === 401 || res.status === 403) {
    throw refusal(
      provider,
      'PAYMENT_NOT_CONFIGURED',
      `refused ${options.credentials ?? 'the credentials'}`,
      res.status,
      parsed,
      options.said,
    );
  }
  // Busy: nothing was done, so it is safe to ask again whatever was asked.
  if (res.status === 429) {
    throw refusal(provider, 'PAYMENT_PROVIDER_UNREACHABLE', 'is busy', 429, parsed, options.said);
  }
  if (res.status >= 500)
    throw refusal(provider, noAnswer, 'failed', res.status, parsed, options.said);
  return { status: res.status, ok: res.ok, body: parsed };
}

/** A `PaymentError` that says what was refused, with the HTTP status and the provider's words. */
export function refusal(
  provider: string,
  code: PaymentErrorCode,
  what: string,
  status: number,
  body: unknown,
  said?: (body: unknown) => string | undefined,
): PaymentError {
  const words = said?.(body)?.trim();
  return new PaymentError(code, provider, `${what} (HTTP ${status}${words ? `, ${words}` : ''})`);
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The record at `key`, or an empty one. */
export function record(value: unknown, key: string): Record<string, unknown> {
  const inner = isRecord(value) ? value[key] : undefined;
  return isRecord(inner) ? inner : {};
}

/** A string or a number as text; undefined for anything else, and for an empty string. */
export function text(value: unknown): string | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return typeof value === 'string' && value !== '' ? value : undefined;
}

/** A provider's decimal (a JSON number or a string) → minor units; undefined when it is neither. */
export function decimalToMinor(value: unknown, currency: string | undefined): number | undefined {
  return currency === undefined ? undefined : fromDecimalAmount(text(value), currency);
}

/** A header's value; names are matched without regard to case. */
export function header(headers: WebhookHeaders, name: string): string | undefined {
  const wanted = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === wanted) return Array.isArray(value) ? value[0] : value;
  }
  return undefined;
}

/** The body as text, as it came. */
export function bodyText(rawBody: Buffer | string): string {
  return typeof rawBody === 'string' ? rawBody : rawBody.toString('utf8');
}

/** A JSON object body, or null. */
export function jsonObject(rawBody: Buffer | string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(bodyText(rawBody)) as unknown;
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** Two secrets compared in constant time. */
export function sameSecret(a: string | undefined, b: string | undefined): boolean {
  if (!a || !b) return false;
  const x = Buffer.from(a, 'utf8');
  const y = Buffer.from(b, 'utf8');
  return x.length === y.length && timingSafeEqual(x, y);
}

/** HMAC-SHA256 of the text with the key, in hex or base64. */
export function hmacSha256(key: string, data: string, encoding: 'hex' | 'base64' = 'hex'): string {
  return createHmac('sha256', key).update(data, 'utf8').digest(encoding);
}

/** A Saudi mobile in E.164 (`+966551234567`), or the number as given when it is not one. */
export function phoneText(phone: string | undefined): string | undefined {
  const trimmed = phone?.trim();
  if (!trimmed) return undefined;
  return normalizeSaudiMobile(trimmed) ?? trimmed;
}

/** A Saudi mobile split for providers that take the country code apart: `966` and `551234567`. */
export function saudiMobileParts(
  phone: string | undefined,
): { countryCode: string; number: string } | null {
  const e164 = normalizeSaudiMobile(phone);
  return e164 ? { countryCode: '966', number: e164.slice(4) } : null;
}

/** The payer's whole name, when given. */
export function fullName(customer: PaymentCustomer | undefined): string | undefined {
  const name = [customer?.givenName, customer?.surname]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(' ');
  return name || undefined;
}

/** An instant's civil date in Riyadh, as `DD-MM-YYYY`. */
export function riyadhDayMonthYear(instant: string): string {
  const [y, m, d] = toBusinessParts(instant).date.split('-');
  return `${d}-${m}-${y}`;
}

/** Throws `PAYMENT_DETAILS_MISSING` naming what is missing, when anything is. */
export function requireDetails(provider: string, missing: (string | false)[]): void {
  const names = missing.filter((name): name is string => Boolean(name));
  if (names.length > 0) {
    throw new PaymentError('PAYMENT_DETAILS_MISSING', provider, `needs ${names.join(', ')}`);
  }
}

/** A provider that keeps no cards refuses `saveCard` rather than ignore it. */
export function refuseSaveCard(provider: string, input: CreatePaymentInput): void {
  if (input.saveCard) {
    throw new PaymentError('PAYMENT_NOT_CONFIGURED', provider, 'keeps no cards in this package');
  }
}

/** The ids a kept card must carry for `provider`; refuses a card kept elsewhere or incomplete. */
export function savedCardIds<K extends string>(
  provider: string,
  card: SavedCard,
  keys: readonly K[],
): Record<K, string> {
  if (card.provider !== provider) {
    throw new PaymentError(
      'PAYMENT_DETAILS_MISSING',
      provider,
      `the card is kept with ${card.provider}, not here`,
    );
  }
  const missing = keys.filter((key) => !text(card.reference[key]));
  requireDetails(
    provider,
    missing.map((key) => `the kept card’s ${key}`),
  );
  return Object.fromEntries(keys.map((key) => [key, card.reference[key] ?? ''])) as Record<
    K,
    string
  >;
}

/** The last four digits in a masked card number: `4111 11## #### 1111`, `XXXX-XXXX-XXXX-1111`. */
export function lastFour(masked: unknown): string | undefined {
  const digits = text(masked)?.replace(/\D/g, '');
  return digits && digits.length >= 4 ? digits.slice(-4) : undefined;
}

/** A card's expiry year in four digits: `27` and `2027` alike. */
export function fullYear(value: unknown): number | undefined {
  const year = Number(text(value) ?? value);
  if (!Number.isInteger(year) || year <= 0) return undefined;
  return year < 100 ? 2000 + year : year;
}
