import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { addCivilDays, businessInstant } from '@rawasi/shared';
import { CLOCK, type Clock } from '../../../common/clock';
import { AppError, ERROR_CODES } from '../../../common/error-codes';
import {
  CALENDAR_DAYS_MAX,
  type CalendarKind,
  type CmsCalendarEntryDto,
  type CmsCalendarQueryDto,
} from './dto/calendar.dto';
import {
  CMS_CALENDAR_REPOSITORY,
  type ICmsCalendarRepository,
} from './interfaces/calendar.repository.interface';
import type { ICmsCalendarService } from './interfaces/calendar.service.interface';

/** More than a calendar can show in its cells. */
const ENTRIES_MAX = 300;
const DAY = 24 * 60 * 60 * 1000;

/** What was published, and what is scheduled, day by day. */
@Injectable()
export class CmsCalendarService implements ICmsCalendarService {
  constructor(
    @Inject(CMS_CALENDAR_REPOSITORY) private readonly calendar: ICmsCalendarRepository,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  async between(
    q: CmsCalendarQueryDto,
    kinds: readonly CalendarKind[],
  ): Promise<CmsCalendarEntryDto[]> {
    // The first moment of the first day in Riyadh, to the first after the last.
    const from = new Date(businessInstant(q.from));
    const to = new Date(businessInstant(addCivilDays(q.to, 1)));
    const days = (to.getTime() - from.getTime()) / DAY;
    if (!(days > 0 && days <= CALENDAR_DAYS_MAX))
      throw AppError.of(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.VALIDATION_ERROR,
        `Ask for ${CALENDAR_DAYS_MAX} days at most, the first before the last`,
        { field: 'to' },
      );
    const now = this.now();
    return (await this.calendar.between(from, to, kinds, ENTRIES_MAX)).map((e) => ({
      ...e,
      state: e.at > now ? 'scheduled' : 'published',
    }));
  }
}
