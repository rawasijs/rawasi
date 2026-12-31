import type { CalendarKind, CmsCalendarEntryDto, CmsCalendarQueryDto } from '../dto/calendar.dto';

export const CMS_CALENDAR_SERVICE = Symbol('CMS_CALENDAR_SERVICE');

export interface ICmsCalendarService {
  between(q: CmsCalendarQueryDto, kinds: readonly CalendarKind[]): Promise<CmsCalendarEntryDto[]>;
}
