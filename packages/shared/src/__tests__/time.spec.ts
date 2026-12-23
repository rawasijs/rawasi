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
import { daysInHijriMonth, formatHijri, fromHijri, parseHijri, toHijri } from '../hijri';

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
  it('converts a Hijri date back', () => {
    expect(fromHijri({ year: 1447, month: 9, day: 1 })).toBe('2026-02-18');
    // Eid al-Fitr 1445, the first of Ramadan and Eid al-Adha 1446
    expect(fromHijri({ year: 1445, month: 10, day: 1 })).toBe('2024-04-10');
    expect(fromHijri({ year: 1446, month: 9, day: 1 })).toBe('2025-03-01');
    expect(fromHijri({ year: 1446, month: 12, day: 10 })).toBe('2025-06-06');
    expect(fromHijri({ year: 1300, month: 1, day: 1 })).toBe('1882-11-12');
    expect(fromHijri({ year: 1600, month: 12, day: 30 })).toBe('2174-11-25');
  });
  it('is one day for one day, both ways', () => {
    for (let civil = '2018-01-01'; civil < '2032-01-01'; civil = addCivilDays(civil, 1))
      expect(fromHijri(toHijri(civil)!)).toBe(civil);
    for (let year = 1300; year <= 1600; year += 5)
      for (let month = 1; month <= 12; month++)
        for (const day of [1, daysInHijriMonth(year, month)])
          expect(toHijri(fromHijri({ year, month, day })!)).toEqual({ year, month, day });
  });
  it('knows the days of a month, and gives null for one it does not have', () => {
    expect(daysInHijriMonth(1447, 8)).toBe(29);
    expect(daysInHijriMonth(1447, 9)).toBe(30);
    expect(daysInHijriMonth(1447, 13)).toBe(0);
    expect(daysInHijriMonth(2026, 1)).toBe(0);
    expect(fromHijri({ year: 1447, month: 8, day: 30 })).toBeNull();
    for (const date of [
      { year: 1447, month: 0, day: 1 },
      { year: 1447, month: 1, day: 31 },
      { year: 1447, month: 1.5, day: 1 },
      { year: Number.NaN, month: 1, day: 1 },
      { year: 1299, month: 12, day: 1 },
      { year: 1601, month: 1, day: 1 },
    ])
      expect(fromHijri(date)).toBeNull();
  });
  it('reads a Hijri date as people write it', () => {
    for (const text of [
      '15/9/1447',
      '15-09-1447 هـ',
      '1447/09/15',
      '١٤٤٧-٠٩-١٥',
      '١٥/٩/١٤٤٧هـ',
      ' 15 رمضان 1447 ',
      '15 رمضان، ١٤٤٧ هـ',
      '15 رمضان 1447 هجرية',
      '15 Ramadan 1447',
      'Ramadan 15, 1447 AH',
      '15.9.1447H',
    ])
      expect(parseHijri(text), text).toEqual({ year: 1447, month: 9, day: 15 });
  });
  it('reads every month as formatHijri writes it, and in its other spellings', () => {
    for (let month = 1; month <= 12; month++) {
      const date = { year: 1447, month, day: 10 };
      for (const locale of ['ar', 'en'] as const)
        expect(parseHijri(formatHijri(fromHijri(date), locale))).toEqual(date);
    }
    const spellings = [
      'المحرم,Muharam',
      'صفر',
      'ربيع أول,Rabi al-Awwal,Rabi ul-Awal',
      'ربيع الثاني,ربيع الآخر,Rabi al-Thani,Rabi al-Akhir',
      'جمادى الأول,جماد أول,Jumada al-Ula,Jumada al-Awwal',
      'جمادى الثانية,جماد ثاني,جمادى الآخر,Jumada al-Akhirah,Jumada al-Thani',
      'Rajab',
      "Sha'ban,Shaaban",
      'Ramadhan',
      'شوّال,Shawal',
      'ذي القعدة,القعدة,Dhul Qadah,Dhu al-Qidah,Zul Qida',
      'ذي الحجة,الحجة,Dhul-Hijjah,Dhu al-Hijja,Thul Hijjah',
    ];
    for (const [i, names] of spellings.entries())
      for (const name of names.split(','))
        expect(parseHijri(`10 ${name} 1447`), name).toEqual({ year: 1447, month: i + 1, day: 10 });
  });
  it('does not read what is not one', () => {
    for (const text of [
      '',
      'رمضان 1447',
      '15/9/47',
      '15/9/2026',
      '2026-02-18',
      '30/8/1447',
      '9/15/1447',
      '15 1447 9',
      '15 فبراير 1447',
      '15 9 رمضان 1447',
      '1447',
    ])
      expect(parseHijri(text), text).toBeNull();
  });
});
