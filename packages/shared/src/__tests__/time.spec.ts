import { describe, expect, it } from 'vitest';
import {
  addCivilDays,
  addCivilMonths,
  addMonths,
  businessInstant,
  businessToday,
  civilDaysBetween,
  daysInMonth,
  isCivilDate,
  toBusinessParts,
} from '../civil-time';
import { EMPTY_VALUE, formatCivilDate, formatDate, formatRelative } from '../format';
import { formatHijri, toHijri } from '../hijri';

describe('civil time in Asia/Riyadh', () => {
  it('reads an instant in the business time zone', () => {
    expect(toBusinessParts('2026-12-14T21:30:00Z')).toEqual({ date: '2026-12-15', time: '00:30' });
  });
  it('gives the instant of a business date and time', () => {
    expect(businessInstant('2026-12-15', '00:30')).toBe('2026-12-14T21:30:00.000Z');
  });
  it('takes today from the clock it is given', () => {
    expect(businessToday(new Date('2026-12-14T22:00:00Z'))).toBe('2026-12-15');
  });
  it('does civil date arithmetic', () => {
    expect(addCivilDays('2026-02-27', 2)).toBe('2026-03-01');
    expect(civilDaysBetween('2026-12-01', '2026-12-14')).toBe(13);
    expect(daysInMonth('2028-02')).toBe(29);
    expect(addMonths('2026-11', 3)).toBe('2027-02');
  });
  it('adds months to a civil date, keeping the day or the month’s last day', () => {
    expect(addCivilMonths('2027-01-15', 1)).toBe('2027-02-15');
    expect(addCivilMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(addCivilMonths('2028-01-31', 1)).toBe('2028-02-29');
    expect(addCivilMonths('2027-03-31', -1)).toBe('2027-02-28');
    expect(addCivilMonths('2027-11-30', 3)).toBe('2028-02-29');
    expect(addCivilMonths('2027-05-10', 12)).toBe('2028-05-10');
  });
  it('validates civil dates', () => {
    expect(isCivilDate('2026-02-28')).toBe(true);
    expect(isCivilDate('2026-02-30')).toBe(false);
    expect(isCivilDate('14/12/2026')).toBe(false);
    // No such month: an answer, not a RangeError.
    expect(isCivilDate('2026-13-45')).toBe(false);
  });
});

describe('format', () => {
  it('formats an instant in the business zone, not the server zone', () => {
    expect(formatDate('2026-12-14T21:30:00Z', 'en')).toBe('15 December 2026');
  });
  it('formats a civil date with no shift', () => {
    expect(formatCivilDate('2026-01-01', 'en')).toBe('1 January 2026');
  });
  it('prints the empty value for missing or broken input', () => {
    expect(formatDate(undefined, 'ar')).toBe(EMPTY_VALUE);
    expect(formatCivilDate('nope', 'ar')).toBe(EMPTY_VALUE);
  });
  it('says how long ago', () => {
    const now = new Date('2026-12-14T12:00:00Z');
    expect(formatRelative('2026-12-14T11:48:00Z', now, 'en')).toBe('12 minutes ago');
  });
});

describe('Hijri (Umm al-Qura)', () => {
  it('converts a Gregorian civil date', () => {
    expect(toHijri('2026-02-18')).toEqual({ year: 1447, month: 9, day: 1 });
  });
  it('formats in English', () => {
    expect(formatHijri('2026-02-18', 'en')).toMatch(/Ramadan 1, 1447|1 Ramadan 1447/);
  });
  it('returns null or the empty value for bad input', () => {
    expect(toHijri('bad')).toBeNull();
    expect(formatHijri(null, 'ar')).toBe(EMPTY_VALUE);
  });
});
