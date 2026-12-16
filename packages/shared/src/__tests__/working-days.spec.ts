import { describe, expect, it } from 'vitest';
import {
  addWorkingDays,
  countWorkingDays,
  isWorkingDay,
  saudiHolidays,
  SAUDI_WEEKEND,
} from '../working-days';

// 2026-12-17 is a Thursday, 2026-12-18 Friday, 2026-12-19 Saturday, 2026-12-20 Sunday.
describe('working days', () => {
  it('takes Friday and Saturday off by default', () => {
    expect(SAUDI_WEEKEND).toEqual([5, 6]);
    expect(isWorkingDay('2026-12-17')).toBe(true);
    expect(isWorkingDay('2026-12-18')).toBe(false);
    expect(isWorkingDay('2026-12-19')).toBe(false);
    expect(isWorkingDay('2026-12-20')).toBe(true);
  });

  it('takes the holidays and the weekend it is given off', () => {
    expect(isWorkingDay('2026-12-20', { holidays: ['2026-12-20'] })).toBe(false);
    expect(isWorkingDay('2026-12-19', { weekend: [5] })).toBe(true);
  });

  it('adds working days after a date, skipping the weekend and holidays', () => {
    expect(addWorkingDays('2026-12-17', 1)).toBe('2026-12-20');
    expect(addWorkingDays('2026-12-17', 3)).toBe('2026-12-22');
    expect(addWorkingDays('2026-12-17', 3, { holidays: ['2026-12-21'] })).toBe('2026-12-23');
    expect(addWorkingDays('2026-12-18', 1)).toBe('2026-12-20');
  });

  it('goes back with a negative count, and stays put with none', () => {
    expect(addWorkingDays('2026-12-20', -1)).toBe('2026-12-17');
    expect(addWorkingDays('2026-12-19', 0)).toBe('2026-12-19');
  });

  it('counts the working days of a span, both ends included', () => {
    expect(countWorkingDays('2026-12-20', '2026-12-24')).toBe(5);
    expect(countWorkingDays('2026-12-17', '2026-12-20')).toBe(2);
    expect(countWorkingDays('2026-12-20', '2026-12-24', { holidays: ['2026-12-22'] })).toBe(4);
    expect(countWorkingDays('2026-12-20', '2026-12-20')).toBe(1);
    expect(countWorkingDays('2026-12-19', '2026-12-19')).toBe(0);
    expect(countWorkingDays('2026-12-24', '2026-12-20')).toBe(0);
  });

  it('refuses what is not a civil date, a fractional count and a week with no working day', () => {
    expect(() => isWorkingDay('2026-02-30')).toThrow(RangeError);
    expect(() => addWorkingDays('2026-12-17', 1.5)).toThrow(RangeError);
    expect(() => addWorkingDays('2026-12-17', 1, { weekend: [0, 1, 2, 3, 4, 5, 6] })).toThrow(
      RangeError,
    );
    expect(() => countWorkingDays('17/12/2026', '2026-12-20')).toThrow(RangeError);
  });
});

const days = (year: number, en: string) =>
  saudiHolidays(year)
    .filter((h) => h.name.en === en)
    .map((h) => h.date);

describe('saudiHolidays', () => {
  it('gives 2025 the days the ministry announced', () => {
    expect(saudiHolidays(2025)).toEqual([
      { date: '2025-02-22', name: { ar: 'يوم التأسيس', en: 'Founding Day' } },
      { date: '2025-03-30', name: { ar: 'عيد الفطر', en: 'Eid al-Fitr' } },
      { date: '2025-03-31', name: { ar: 'عيد الفطر', en: 'Eid al-Fitr' } },
      { date: '2025-04-01', name: { ar: 'عيد الفطر', en: 'Eid al-Fitr' } },
      { date: '2025-04-02', name: { ar: 'عيد الفطر', en: 'Eid al-Fitr' } },
      { date: '2025-06-05', name: { ar: 'عيد الأضحى', en: 'Eid al-Adha' } },
      { date: '2025-06-06', name: { ar: 'عيد الأضحى', en: 'Eid al-Adha' } },
      { date: '2025-06-07', name: { ar: 'عيد الأضحى', en: 'Eid al-Adha' } },
      { date: '2025-06-08', name: { ar: 'عيد الأضحى', en: 'Eid al-Adha' } },
      { date: '2025-09-23', name: { ar: 'اليوم الوطني', en: 'National Day' } },
    ]);
  });

  it('starts Eid al-Fitr the day after 29 Ramadan, even when Ramadan has 30 days', () => {
    // 29 Ramadan 1447 is 2026-03-18 and 30 Ramadan 2026-03-19.
    expect(days(2026, 'Eid al-Fitr')).toEqual([
      '2026-03-19',
      '2026-03-20',
      '2026-03-21',
      '2026-03-22',
    ]);
    expect(days(2026, 'Eid al-Adha')).toEqual([
      '2026-05-26',
      '2026-05-27',
      '2026-05-28',
      '2026-05-29',
    ]);
  });

  it('gives both Eids of a year that has two, and splits an Eid across the new year', () => {
    expect(days(2033, 'Eid al-Fitr')).toEqual([
      '2033-01-02',
      '2033-01-03',
      '2033-01-04',
      '2033-01-05',
      '2033-12-22',
      '2033-12-23',
      '2033-12-24',
      '2033-12-25',
    ]);
    expect(days(2071, 'Eid al-Adha').slice(-1)).toEqual(['2071-12-31']);
    expect(days(2072, 'Eid al-Adha').slice(0, 3)).toEqual([
      '2072-01-01',
      '2072-01-02',
      '2072-01-03',
    ]);
  });

  it('feeds the working-day count', () => {
    const holidays = saudiHolidays(2025).map((h) => h.date);
    // Sunday 2025-03-30 to Thursday 2025-04-03: Eid takes the first four.
    expect(countWorkingDays('2025-03-30', '2025-04-03', { holidays })).toBe(1);
    expect(addWorkingDays('2025-03-27', 1, { holidays })).toBe('2025-04-03');
  });

  it('covers 2022 to 2170 only', () => {
    expect(() => saudiHolidays(2021)).toThrow(RangeError);
    expect(() => saudiHolidays(2171)).toThrow(RangeError);
    expect(() => saudiHolidays(2025.5)).toThrow(RangeError);
  });
});
