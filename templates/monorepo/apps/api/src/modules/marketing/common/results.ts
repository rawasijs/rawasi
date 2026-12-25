import { MARKETING_CHANNELS, type MarketingChannel } from '@rawasi/marketing';
import type { ConversionEvent } from '@rawasi/marketing/server';

/** What was spent and what it brought, over any days. Money in halalas. */
export interface Counts {
  visits: number;
  /** WhatsApp or a call pressed on the site. */
  contacts: number;
  leads: number;
  applications: number;
  purchases: number;
  /** What the purchases came to, refunds taken off. */
  revenue: number;
  spend: number;
  /** Clicks the platforms charged for. */
  clicks: number;
}

export const NOTHING: Readonly<Counts> = {
  visits: 0,
  contacts: 0,
  leads: 0,
  applications: 0,
  purchases: 0,
  revenue: 0,
  spend: 0,
  clicks: 0,
};
export const COUNT_KEYS = Object.keys(NOTHING) as (keyof Counts)[];

export function plus(a: Counts, b: Partial<Counts>): Counts {
  const sum = { ...a };
  for (const key of COUNT_KEYS) sum[key] += b[key] ?? 0;
  return sum;
}

export const totalOf = (rows: readonly Partial<Counts>[]): Counts =>
  rows.reduce<Counts>(plus, NOTHING);

/** What rows come to by what they share, in the order it was first met. */
export function addUp<Row extends Partial<Counts>, Key>(
  rows: readonly Row[],
  keyOf: (row: Row) => Key,
): Map<Key, Counts> {
  const sums = new Map<Key, Counts>();
  for (const row of rows) {
    const key = keyOf(row);
    sums.set(key, plus(sums.get(key) ?? NOTHING, row));
  }
  return sums;
}

const brought = (c: Counts) => c.leads + c.applications + c.purchases;
/** What brought the most first: who asked, applied and paid, then who came, then what it cost. */
export const byWorth = (a: Counts, b: Counts): number =>
  brought(b) - brought(a) || b.visits - a.visits || b.contacts - a.contacts || b.spend - a.spend;

const placeOf = (channel: MarketingChannel | null) =>
  channel === null ? MARKETING_CHANNELS.length : MARKETING_CHANNELS.indexOf(channel);
/**
 * Channels that brought the same, in the order of their list and an unknown source after them:
 * each database gives equal rows in an order of its own.
 */
export const byChannel = (a: MarketingChannel | null, b: MarketingChannel | null): number =>
  placeOf(a) - placeOf(b);

/** The counts of one event, as many as they were. */
export const countsOf = (event: ConversionEvent, count: number, value: number): Partial<Counts> =>
  event === 'purchase'
    ? { purchases: count, revenue: value }
    : event === 'application'
      ? { applications: count }
      : { leads: count };

const rounded = (value: number, places: number) => Number(value.toFixed(places));

/**
 * Of a hundred visits, how many asked, to one decimal; null while nobody came. Nobody is counted
 * twice, but one may ask the day after they came: never past a hundred.
 */
export const rateOf = (visits: number, leads: number): number | null =>
  visits > 0 ? rounded(Math.min(100, (leads / visits) * 100), 1) : null;

/** The counts, with what they say of one another. */
export const resultsOf = (counts: Counts) => ({
  ...counts,
  leadRate: rateOf(counts.visits, counts.leads),
  costPerLead:
    counts.spend > 0 && counts.leads > 0 ? Math.round(counts.spend / counts.leads) : null,
  returnOnSpend: counts.spend > 0 ? rounded(counts.revenue / counts.spend, 2) : null,
});
