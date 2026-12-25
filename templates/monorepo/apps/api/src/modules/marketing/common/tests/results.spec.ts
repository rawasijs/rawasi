import { describe, expect, it } from 'vitest';
import {
  addUp,
  byChannel,
  byWorth,
  countsOf,
  NOTHING,
  plus,
  rateOf,
  resultsOf,
  totalOf,
} from '../results';

describe('what marketing brought', () => {
  it('counts each event as what it is', () => {
    expect(countsOf('lead', 3, 0)).toEqual({ leads: 3 });
    expect(countsOf('application', 2, 0)).toEqual({ applications: 2 });
    expect(countsOf('purchase', 2, 115_000)).toEqual({ purchases: 2, revenue: 115_000 });
  });

  it('adds up rows by what they share', () => {
    const rows = [
      { day: 'a', visits: 2 },
      { day: 'b', visits: 1 },
      { day: 'a', leads: 1, visits: 1 },
    ];
    expect([...addUp(rows, (r) => r.day)]).toEqual([
      ['a', { ...NOTHING, visits: 3, leads: 1 }],
      ['b', { ...NOTHING, visits: 1 }],
    ]);
    expect(totalOf(rows)).toEqual({ ...NOTHING, visits: 4, leads: 1 });
    expect(totalOf([])).toEqual(NOTHING);
  });

  it('says what a request cost, and what a riyal brought', () => {
    const counts = plus(NOTHING, {
      visits: 300,
      leads: 7,
      purchases: 1,
      revenue: 450_000,
      spend: 150_000,
    });
    expect(resultsOf(counts)).toMatchObject({
      leadRate: 2.3,
      costPerLead: 21_429,
      returnOnSpend: 3,
    });
  });

  it('says nothing where there is nothing to divide by', () => {
    expect(resultsOf(NOTHING)).toMatchObject({
      leadRate: null,
      costPerLead: null,
      returnOnSpend: null,
    });
    // Spent, and nobody asked yet: no cost of a request, and it brought nothing back.
    expect(resultsOf({ ...NOTHING, spend: 100 })).toMatchObject({
      costPerLead: null,
      returnOnSpend: 0,
    });
  });

  it('never says more than a hundred in a hundred', () => {
    expect(rateOf(2, 3)).toBe(100);
  });

  it('puts what brought requests before what brought visits alone', () => {
    const asked = { ...NOTHING, leads: 1, visits: 5 };
    const seen = { ...NOTHING, visits: 900 };
    const paid = { ...NOTHING, spend: 900 };
    expect([paid, seen, asked].sort(byWorth)).toEqual([asked, seen, paid]);
  });

  it('puts channels that brought the same as they are listed, an unknown one last', () => {
    expect([null, 'tiktok' as const, 'meta' as const].sort(byChannel)).toEqual([
      ...['meta', 'tiktok', null],
    ]);
  });
});
