import { addCivilDays, civilDaysBetween } from '@rawasi/shared';
import { daysOf, lengthOf, type Period } from './days';

/** A bill: an amount for some days, the clicks it charged for among them. */
export interface Bill {
  startsOn: string;
  endsOn: string;
  amount: number;
  clicks: number;
}

/** The first `days` days' part of a whole spread over `of` days: parts add up to it exactly. */
const upTo = (whole: number, days: number, of: number) => Math.round((whole * days) / of);
const part = (whole: number, first: number, last: number, of: number) =>
  upTo(whole, last + 1, of) - upTo(whole, first, of);

/** The days of a bill that are in a period, counted from its first; null when none is. */
function shared({ startsOn, endsOn }: Bill, { from, to }: Period) {
  const first = Math.max(0, civilDaysBetween(startsOn, from));
  const last = civilDaysBetween(startsOn, endsOn < to ? endsOn : to);
  return first <= last ? { first, last, of: lengthOf({ from: startsOn, to: endsOn }) } : null;
}

/** What a bill comes to in a period: its amount spread evenly over its days. */
export function spentIn(bill: Bill, period: Period): { spend: number; clicks: number } {
  const days = shared(bill, period);
  if (!days) return { spend: 0, clicks: 0 };
  const { first, last, of } = days;
  return { spend: part(bill.amount, first, last, of), clicks: part(bill.clicks, first, last, of) };
}

/** The same, day by day: the days add up to the period's exactly. */
export function spentByDay(
  bill: Bill,
  period: Period,
): { day: string; spend: number; clicks: number }[] {
  const days = shared(bill, period);
  if (!days) return [];
  const { first, last, of } = days;
  return daysOf({
    from: addCivilDays(bill.startsOn, first),
    to: addCivilDays(bill.startsOn, last),
  }).map((day, i) => ({
    day,
    spend: part(bill.amount, first + i, first + i, of),
    clicks: part(bill.clicks, first + i, first + i, of),
  }));
}
