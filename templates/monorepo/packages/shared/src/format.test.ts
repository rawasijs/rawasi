import { describe, expect, it } from 'vitest';
import {
  ago,
  civilDate,
  initialsOf,
  instantDate,
  mobile,
  money,
  nearDay,
  parseSar,
  sarInput,
  today,
  whole,
  fileSize,
} from './format';

describe('money and its input', () => {
  it('shows halalas without .00 when whole, with them when not', () => {
    expect(money(350_000)).toBe('3,500');
    expect(money(350_050)).toBe('3,500.50');
    expect(money(null)).toBe('—');
  });

  it('shows a count with its thousands', () => {
    expect(whole(1_048_575)).toBe('1,048,575');
  });

  it('reads what a person types: Arabic digits, commas and spaces', () => {
    expect(parseSar('3,500')).toBe(350_000);
    expect(parseSar('٣٥٠٠')).toBe(350_000);
    expect(parseSar(' 12.5 ')).toBe(1_250);
    expect(parseSar('abc')).toBeNull();
    expect(parseSar('-5')).toBeNull();
  });

  it('puts an amount back in a form the way it reads back', () => {
    expect(sarInput(350_050)).toBe('3500.5');
    expect(parseSar(sarInput(350_050))).toBe(350_050);
    expect(sarInput(null)).toBe('');
  });
});

describe('dates, mobiles and names', () => {
  it('reads civil dates in Arabic, with or without the year', () => {
    expect(civilDate('2026-12-01')).toBe('1 ديسمبر 2026');
    expect(civilDate('2026-12-01', false)).toBe('1 ديسمبر');
  });

  it('says a day near this one as people do', () => {
    // Already Tuesday the 15th in Riyadh.
    const now = new Date('2026-12-14T21:30:00Z');
    expect(nearDay('2026-12-14', now)).toBe('أمس');
    expect(nearDay('2026-12-15', now)).toBe('اليوم');
    expect(nearDay('2026-12-16', now)).toBe('غدًا');
    expect(nearDay('2026-12-20', now)).toBe('الأحد، 20 ديسمبر');
    expect(nearDay('2026-12-10', now)).toBe('الخميس، 10 ديسمبر');
  });

  it('reads an instant in Riyadh, with or without the year', () => {
    // 22:30 UTC on the 30th is already the 1st in Riyadh (UTC+3).
    expect(instantDate('2026-11-30T22:30:00Z')).toBe('1 ديسمبر 2026');
    expect(instantDate('2026-11-30T22:30:00Z', false)).toBe('1 ديسمبر');
  });

  it('says how long ago something happened', () => {
    const now = new Date('2026-12-14T09:00:00Z');
    expect(ago('2026-12-14T08:55:00Z', now)).toBe('قبل 5 دقائق');
    expect(ago('2026-12-13T09:00:00Z', now)).toBe('أمس');
    expect(ago(null, now)).toBe('—');
  });

  it('knows the business day in Riyadh', () => {
    expect(today(new Date('2026-12-14T21:30:00Z'))).toBe('2026-12-15');
  });

  it('writes a mobile the way Saudis read it', () => {
    expect(mobile('+966551234567')).toBe('055 123 4567');
    expect(mobile(null)).toBe('—');
  });

  it('takes the initials of the first name and the last', () => {
    // Apart, so they do not join into a word.
    expect(initialsOf('سارة أحمد')).toBe('س أ');
    expect(initialsOf('نورة  السبيعي العتيبي')).toBe('ن ع');
    // «عبد الله» is one name.
    expect(initialsOf('عبد الله محمد')).toBe('ع م');
    expect(initialsOf('Sara')).toBe('S');
    expect(initialsOf('Admin User')).toBe('AU');
    // Never half a character.
    expect(initialsOf('😀 محمد')).toBe('م');
  });

  it('says a size', () => {
    expect(fileSize(820)).toBe('820 B');
    expect(fileSize(14_336)).toBe('14 KB');
    expect(fileSize(2_516_582)).toBe('2.4 MB');
    expect(fileSize(38 * 1024 ** 3)).toBe('38 GB');
  });
});
