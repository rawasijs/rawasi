import { randomBytes, randomInt } from 'node:crypto';
import { businessToday } from '@rawasi/shared';

export const LINK_STATUSES = ['pending', 'paid', 'refunded', 'cancelled'] as const;
export type LinkStatus = (typeof LINK_STATUSES)[number];

/**
 * A refund's: `waiting` for an approval; `unsent`: the gateway did not answer, and it may be sent
 * again; `sending`; `unknown`: sent, and nobody said whether it was made; `done`; `failed`: the
 * gateway refused it; `refused`: whoever approves did.
 */
export const REFUND_STATUSES = [
  'waiting',
  'unsent',
  'sending',
  'unknown',
  'done',
  'failed',
  'refused',
] as const;
export type RefundStatus = (typeof REFUND_STATUSES)[number];
/** Those whose money is given back, or may be: never asked for twice. */
export const REFUND_HOLDS: RefundStatus[] = ['waiting', 'unsent', 'sending', 'unknown', 'done'];
/** Those a person may settle, having looked in the gateway's dashboard. */
export const REFUND_UNSURE: RefundStatus[] = ['unsent', 'sending', 'unknown'];

/** The least a gateway takes, and the most one link asks for: 1 to 1,000,000 riyals (halalas). */
export const AMOUNT_MIN = 100;
export const AMOUNT_MAX = 100_000_000;

/** What a link ends with: nobody guesses it. */
export const newToken = (): string => randomBytes(24).toString('base64url');
export const TOKEN = /^[A-Za-z0-9_-]{32}$/;

/** Without the letters and figures people mistake for one another. */
const LETTERS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const newReference = (): string =>
  `PL-${Array.from({ length: 7 }, () => LETTERS[randomInt(LETTERS.length)]).join('')}`;

/** A civil day (`2027-01-15`) as the database keeps it, and back. */
export const dayAt = (day: string): Date => new Date(`${day}T00:00:00.000Z`);
export const dayIn = (date: Date): string => date.toISOString().slice(0, 10);

/** Whether its last day has gone by, in Riyadh. */
export const isExpired = (link: { status: string; payBy: Date | null }, now: Date): boolean =>
  link.status === 'pending' && link.payBy !== null && dayIn(link.payBy) < businessToday(now);

/** The key a record holds while it has a link that waits or is paid. */
export const openKey = (scopeId: string, kind: string, subjectId: string) =>
  `${scopeId}:${kind}:${subjectId}`;

/** A payer's name, as gateways ask for it: in two. */
export function namesOf(name: string): { givenName: string; surname: string } {
  const [givenName = name, ...rest] = name.trim().split(/\s+/);
  return { givenName, surname: rest.join(' ') || givenName };
}
