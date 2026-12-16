import { addCivilDays, civilWeekday, isCivilDate } from './civil-time';
import { toHijri } from './hijri';
import type { Localized } from './locale';

/** Friday and Saturday, the weekend in Saudi Arabia (0 = Sunday … 6 = Saturday). */
export const SAUDI_WEEKEND: readonly number[] = [5, 6];

/** Which days are off. */
export interface WorkingCalendar {
  /** Days of the week off, 0 = Sunday. Default: `SAUDI_WEEKEND`. */
  weekend?: readonly number[];
  /** Civil dates off (`YYYY-MM-DD`): the official holidays and the business's own. */
  holidays?: Iterable<string>;
}

interface Days {
  weekend: ReadonlySet<number>;
  holidays: ReadonlySet<string>;
}

function daysOff(calendar: WorkingCalendar | undefined): Days {
  const weekend = new Set(calendar?.weekend ?? SAUDI_WEEKEND);
  if (weekend.size >= 7) throw new RangeError('A working calendar needs at least one working day');
  return { weekend, holidays: new Set(calendar?.holidays ?? []) };
}

function civil(date: string): string {
  if (!isCivilDate(date))
    throw new RangeError(`Not a civil date (YYYY-MM-DD): ${JSON.stringify(date)}`);
  return date;
}

const works = (date: string, { weekend, holidays }: Days): boolean =>
  !weekend.has(civilWeekday(date)) && !holidays.has(date);

/** Whether `date` (YYYY-MM-DD) is a working day: not on the weekend, not a holiday. */
export function isWorkingDay(date: string, calendar?: WorkingCalendar): boolean {
  return works(civil(date), daysOff(calendar));
}

/**
 * The working day `days` working days after `date` (before it, when negative); `date` itself does
 * not count. «Within three working days» of Thursday 2026-12-17 is Tuesday 2026-12-22.
 */
export function addWorkingDays(date: string, days: number, calendar?: WorkingCalendar): string {
  if (!Number.isInteger(days)) throw new RangeError(`days must be a whole number: ${days}`);
  const off = daysOff(calendar);
  const step = days < 0 ? -1 : 1;
  let day = civil(date);
  for (let left = Math.abs(days); left > 0;) {
    day = addCivilDays(day, step);
    if (works(day, off)) left--;
  }
  return day;
}

/**
 * How many working days there are from `from` to `to`, both counted: a leave from Sunday
 * 2026-12-20 to Thursday 2026-12-24 takes five. Zero when `to` is before `from`.
 */
export function countWorkingDays(from: string, to: string, calendar?: WorkingCalendar): number {
  const off = daysOff(calendar);
  const last = civil(to);
  let count = 0;
  for (let day = civil(from); day <= last; day = addCivilDays(day, 1)) {
    if (works(day, off)) count++;
  }
  return count;
}

/** An official holiday on one day. */
export interface Holiday {
  date: string;
  name: Required<Localized>;
}

const FOUNDING_DAY = { ar: 'يوم التأسيس', en: 'Founding Day' };
const NATIONAL_DAY = { ar: 'اليوم الوطني', en: 'National Day' };
const EID_AL_FITR = { ar: 'عيد الفطر', en: 'Eid al-Fitr' };
const EID_AL_ADHA = { ar: 'عيد الأضحى', en: 'Eid al-Adha' };

/**
 * The paid holidays the Labor Law's implementing regulations give (Article 24) that fall in a
 * Gregorian year, by the Umm al-Qura calendar: Eid al-Fitr, four days from the day after
 * 29 Ramadan; Eid al-Adha, four days from the day of Arafah (9 Dhu al-Hijjah); National Day,
 * 23 September; Founding Day, 22 February. The rules as they stand since Founding Day joined
 * them in 2022, so 2022 to 2170 (where the calendar's tables end). These are the days the rules
 * give: the ministry announces each year's, and a holiday that meets the weekend can bring another
 * day off. Add those to your own list (`[...saudiHolidays(2027).map((h) => h.date), '2027-…']`).
 */
export function saudiHolidays(year: number): Holiday[] {
  if (!Number.isInteger(year) || year < 2022 || year > 2170) {
    throw new RangeError(`saudiHolidays covers 2022 to 2170: ${year}`);
  }
  const holidays: Holiday[] = [];
  const add = (start: string, length: number, name: Required<Localized>) => {
    for (let i = 0; i < length; i++) {
      const date = addCivilDays(start, i);
      if (date.startsWith(`${year}-`)) holidays.push({ date, name });
    }
  };
  // An Eid that starts in the last days of December runs into January.
  for (let day = `${year - 1}-12-28`; day <= `${year}-12-31`; day = addCivilDays(day, 1)) {
    const hijri = toHijri(day);
    if (hijri?.month === 9 && hijri.day === 29) add(addCivilDays(day, 1), 4, EID_AL_FITR);
    if (hijri?.month === 12 && hijri.day === 9) add(day, 4, EID_AL_ADHA);
  }
  add(`${year}-02-22`, 1, FOUNDING_DAY);
  add(`${year}-09-23`, 1, NATIONAL_DAY);
  return holidays.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}
