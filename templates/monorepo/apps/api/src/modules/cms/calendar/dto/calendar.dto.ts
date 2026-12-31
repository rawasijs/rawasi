import { ApiProperty } from '@nestjs/swagger';
import { SUPPORTED_LOCALES } from '@rawasi/shared';
import { Matches } from 'class-validator';

/** A month with the ends of those beside it, and some over. */
export const CALENDAR_DAYS_MAX = 62;
export const ENTRY_KINDS = ['page', 'post'] as const;
export type CalendarKind = (typeof ENTRY_KINDS)[number];
const CIVIL_DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export class CmsCalendarQueryDto {
  @ApiProperty({ format: 'date', example: '2026-12-01', description: 'The first day, in Riyadh' })
  @Matches(CIVIL_DATE)
  from: string;

  @ApiProperty({
    ...{ format: 'date', example: '2026-12-31' },
    description: `The last day; ${CALENDAR_DAYS_MAX} days at most`,
  })
  @Matches(CIVIL_DATE)
  to: string;
}

/** A page or a post on the day it went out, or will. */
export class CmsCalendarEntryDto {
  @ApiProperty({ enum: ENTRY_KINDS }) kind: CalendarKind;
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() title: string;
  @ApiProperty({ enum: [...SUPPORTED_LOCALES] }) locale: string;
  @ApiProperty({ enum: ['published', 'scheduled'] }) state: 'published' | 'scheduled';
  @ApiProperty() at: Date;
}
