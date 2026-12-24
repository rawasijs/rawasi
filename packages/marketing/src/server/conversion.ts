import { createHash } from 'node:crypto';
import { normalizeSaudiMobile } from '@rawasi/shared';
import type { AdSignals, ShownSource } from '../attribution';

/** What a platform is told of: details left, a whole request handed in, a payment made. */
export const CONVERSION_EVENTS = ['lead', 'application', 'purchase'] as const;
export type ConversionEvent = (typeof CONVERSION_EVENTS)[number];

/** A moment worth telling, as the project's own record says it. */
export interface Conversion {
  event: ConversionEvent;
  /** The record: a message, a booking, a payment. */
  entityId: string;
  /** The event's number. The browser told of it by the same one is counted once. */
  reference: string;
  happenedAt: Date;
  /** Halalas, for a payment. */
  value: number | null;
  /** What `value` is in. SAR unless it says. */
  currency?: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  /** The page of the site it began on. */
  url: string;
  source: ShownSource;
  /** What matches it to a click; null when the visitor may not be measured. */
  signals: AdSignals | null;
  /** What else the project says of it. Told to its own webhook alone. */
  details?: Readonly<Record<string, string | number | boolean | null>>;
}

/** How a platform is reached: the pixel's id (the webhook's address), and its secret, opened. */
export interface ConversionSettings {
  id: string;
  secret: string;
  /** The platform's own code for trying events out (its «Test events»). */
  testCode: string | null;
  /** Checked and answered for, never counted. */
  test: boolean;
  now: Date;
}

export interface HttpRequest {
  url: string;
  headers: Record<string, string>;
  body: string;
}

export interface HttpAnswer {
  status: number;
  body: string;
}

/** A platform: what it is sent, and what its answer means (null: taken). */
export interface ConversionProvider {
  /** The events it is told of by the server; the others it hears from the browser alone. */
  events: readonly ConversionEvent[];
  request(conversion: Conversion, settings: ConversionSettings): HttpRequest;
  problem(answer: HttpAnswer): string | null;
}

export const sha256 = (text: string): string => createHash('sha256').update(text).digest('hex');

/** A phone with its country's code, digits alone (`966551234567`), or null when that is unknown. */
export function phoneDigits(phone: string | null): string | null {
  if (!phone) return null;
  const saudi = normalizeSaudiMobile(phone);
  if (saudi) return saudi.replace(/\D/g, '');
  const typed = phone.replace(/[^\d+]/g, '');
  const digits = typed.startsWith('+')
    ? typed.slice(1)
    : typed.startsWith('00')
      ? typed.slice(2)
      : null;
  return digits && /^[1-9]\d{7,14}$/.test(digits) ? digits : null;
}

export const emailKey = (email: string | null): string | null =>
  email?.trim().toLowerCase() || null;

/** The amount as the platforms take it (149.5), or nothing. */
export const money = ({
  value,
  currency,
}: Conversion): { currency: string; value: number } | null =>
  value === null ? null : { currency: currency ?? 'SAR', value: value / 100 };

export const seconds = (date: Date): number => Math.floor(date.getTime() / 1000);

/** A JSON answer read without trusting it: `{}` when it is not one. */
export function jsonOf(body: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(body);
    return value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export const isOk = ({ status }: HttpAnswer): boolean => status >= 200 && status < 300;

/** What went wrong, short enough to keep and show. */
export const said = (answer: HttpAnswer, message: unknown): string =>
  `${answer.status}: ${typeof message === 'string' && message ? message : answer.body}`.slice(
    0,
    500,
  );

/** Without its empty parts: a platform refuses a null where it expects a text. */
export const given = <T extends Record<string, unknown>>(o: T): Partial<T> =>
  Object.fromEntries(
    Object.entries(o).filter(([, v]) => v !== null && v !== undefined && v !== ''),
  ) as Partial<T>;
