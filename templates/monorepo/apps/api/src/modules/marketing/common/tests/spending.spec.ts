import { describe, expect, it } from 'vitest';
import { spentByDay, spentIn } from '../spending';

const bill = { startsOn: '2027-01-01', endsOn: '2027-01-03', amount: 1000, clicks: 2 };
const sum = (days: { spend: number }[]) => days.reduce((total, d) => total + d.spend, 0);

describe('a bill spread over its days', () => {
  it('is all of it when all its days are in', () => {
    expect(spentIn(bill, { from: '2026-12-01', to: '2027-01-31' })).toEqual({
      spend: 1000,
      clicks: 2,
    });
  });

  it('is only the part of the days that are in', () => {
    expect(spentIn(bill, { from: '2027-01-03', to: '2027-02-01' }).spend).toBe(333);
    expect(spentIn(bill, { from: '2027-01-02', to: '2027-01-02' }).spend).toBe(334);
    expect(spentIn(bill, { from: '2027-01-04', to: '2027-02-01' })).toEqual({
      spend: 0,
      clicks: 0,
    });
    expect(spentIn(bill, { from: '2026-12-01', to: '2026-12-31' }).spend).toBe(0);
  });

  it('comes to the same whether its days or its weeks are added up', () => {
    const month = { startsOn: '2027-01-01', endsOn: '2027-01-31', amount: 100_001, clicks: 77 };
    const whole = { from: '2027-01-01', to: '2027-01-31' };
    expect(sum(spentByDay(month, whole))).toBe(100_001);
    const halves = [
      { from: '2027-01-01', to: '2027-01-16' },
      { from: '2027-01-17', to: '2027-01-31' },
    ].map((half) => spentIn(month, half));
    expect(sum(halves)).toBe(100_001);
    expect(halves[0]!.clicks + halves[1]!.clicks).toBe(77);
    const part = { from: '2027-01-10', to: '2027-01-12' };
    expect(sum(spentByDay(month, part))).toBe(spentIn(month, part).spend);
  });

  it('names its days', () => {
    expect(spentByDay(bill, { from: '2027-01-02', to: '2027-01-09' }).map((d) => d.day)).toEqual([
      '2027-01-02',
      '2027-01-03',
    ]);
    expect(spentByDay(bill, { from: '2027-02-02', to: '2027-02-09' })).toEqual([]);
  });

  it('takes a bill of one day', () => {
    const day = { startsOn: '2027-01-05', endsOn: '2027-01-05', amount: 250, clicks: 0 };
    expect(spentIn(day, { from: '2027-01-05', to: '2027-01-05' }).spend).toBe(250);
  });
});
