import type { MarketingResults } from '@starter/api-types';
import { money, whole } from '@starter/shared';

/** What a report tells of a period, a channel or a campaign. */
export type Measure = keyof MarketingResults;
/** As much of it as is known of something: a page's figures hold no amounts. */
export type Figures = Partial<Record<Measure, number | null>>;

interface About {
  /** Counted, an amount in halalas, riyals for each riyal spent, or so many of a hundred. */
  is: 'count' | 'money' | 'riyals' | 'percent';
  /** The way that is good news; null for what is neither. */
  good: 'up' | 'down' | null;
}

const ABOUT: Readonly<Record<Measure, About>> = {
  visits: { is: 'count', good: 'up' },
  contacts: { is: 'count', good: 'up' },
  leads: { is: 'count', good: 'up' },
  leadRate: { is: 'percent', good: 'up' },
  applications: { is: 'count', good: 'up' },
  purchases: { is: 'count', good: 'up' },
  revenue: { is: 'money', good: 'up' },
  clicks: { is: 'count', good: 'up' },
  spend: { is: 'money', good: null },
  costPerLead: { is: 'money', good: 'down' },
  returnOnSpend: { is: 'riyals', good: 'up' },
};

/** In the order they are read: what came, what it became, what it cost. */
export const MEASURES = Object.keys(ABOUT) as Measure[];
export const aboutOf = (measure: Measure) => ABOUT[measure];
export const inRiyals = (measure: Measure) =>
  ABOUT[measure].is === 'money' || ABOUT[measure].is === 'riyals';

/** From here on, an amount's halalas are only noise: 14,323 riyals, not 14,323.33. */
const LARGE = 100_000;

/** A figure as it is read, without its currency. */
export function figureOf(measure: Measure, value: number): string {
  switch (ABOUT[measure].is) {
    case 'money':
      return money(value >= LARGE ? Math.round(value / 100) * 100 : value);
    case 'riyals':
      return money(Math.round(value * 100));
    case 'percent':
      return `${value}%`;
    case 'count':
      return whole(value);
  }
}
