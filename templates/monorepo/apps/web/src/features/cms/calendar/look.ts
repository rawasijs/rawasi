import type { CmsCalendarEntry } from '@starter/api-types';
import { LOCALE } from '@starter/shared';

/** What the calendar shows or takes: a draft has no day yet. */
export type Dated = Pick<CmsCalendarEntry, 'kind' | 'id' | 'title'> & {
  state: CmsCalendarEntry['state'] | 'draft';
  at: string | null;
};
export const keyOf = (e: Pick<Dated, 'kind' | 'id'>) => `${e.kind} ${e.id}`;

/** Noon in UTC is the same day everywhere people read this. */
const noon = (date: string) => new Date(`${date}T12:00:00Z`);

export const monthName = (month: string) =>
  new Intl.DateTimeFormat(`${LOCALE}-u-ca-gregory-nu-latn`, {
    ...{ month: 'long', year: 'numeric', timeZone: 'UTC' },
  }).format(noon(`${month}-01`));
export const dayName = (date: string) =>
  new Intl.DateTimeFormat(LOCALE, { weekday: 'long', timeZone: 'UTC' }).format(noon(date));
export const timeOf = (iso: string) =>
  new Intl.DateTimeFormat(`${LOCALE}-u-nu-latn`, {
    ...{ hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Riyadh' },
  }).format(new Date(iso));
/** As a time input holds it (`09:30`), in Riyadh. */
export const clockOf = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', {
    ...{ hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Riyadh' },
  }).format(new Date(iso));
