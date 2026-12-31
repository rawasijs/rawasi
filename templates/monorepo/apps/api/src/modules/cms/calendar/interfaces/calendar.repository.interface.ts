import type { Db } from '../../../../database/prisma.service';
import type { CalendarKind } from '../dto/calendar.dto';

export const CMS_CALENDAR_REPOSITORY = Symbol('CMS_CALENDAR_REPOSITORY');

export interface CalendarRow {
  kind: CalendarKind;
  id: string;
  title: string;
  locale: string;
  at: Date;
}

export interface ICmsCalendarRepository {
  /** What is set to be public in a time: `from` in it, `to` not; the earliest first. */
  between(
    from: Date,
    to: Date,
    kinds: readonly CalendarKind[],
    take: number,
    db?: Db,
  ): Promise<CalendarRow[]>;
}
