import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { SearchPaginationQueryDto, UuidLookupQueryDto } from '@rawasi/nest-common';

/** A civil date: `YYYY-MM-DD`. */
const CIVIL_DATE = /^\d{4}-\d{2}-\d{2}$/;
const WHOSE = /^(me|none|all|[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i;

/** Whose follow-ups are asked for. */
const IsWhose = () =>
  applyDecorators(
    ApiPropertyOptional({
      type: String,
      default: 'all',
      description:
        '`me`, `none` (nobody’s, or of someone whose account is stopped), `all`, or a person’s id',
    }),
    IsOptional(),
    Matches(WHOSE),
  );

/** What a record waits for: its day has come, is ahead, or was never set; or it is finished with. */
export const FOLLOW_UP_STATUSES = ['now', 'coming', 'unplanned', 'done', 'any'] as const;
export type FollowUpStatus = (typeof FOLLOW_UP_STATUSES)[number];

export class FollowUpScopeDto {
  @IsWhose()
  assignee: string = 'all';
}

export class FollowUpQueryDto extends SearchPaginationQueryDto {
  @ApiPropertyOptional({
    enum: [...FOLLOW_UP_STATUSES],
    default: 'now',
    description: 'now (today’s and the late), coming, unplanned (no day yet), done, or any of them',
  })
  @IsOptional()
  @IsIn(FOLLOW_UP_STATUSES)
  status: FollowUpStatus = 'now';

  @IsWhose()
  assignee: string = 'all';
}

export class FollowUpPersonDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
}

export class FollowUpAssigneeDto extends FollowUpPersonDto {
  @ApiProperty({ description: 'False once their account is stopped: someone else has to take it' })
  isActive: boolean;
}

/** Who goes back to a record, and when. */
export class FollowUpStateDto {
  @ApiProperty({ type: FollowUpAssigneeDto, nullable: true, description: 'Null: nobody yet' })
  assignee: FollowUpAssigneeDto | null;
  @ApiProperty({ type: String, format: 'date', nullable: true, example: '2027-01-15' })
  dueOn: string | null;
  @ApiProperty({ description: 'Its day has gone by, and it still waits' })
  isLate: boolean;
  @ApiProperty({ type: Date, nullable: true, description: 'Null while it waits' })
  doneAt: Date | null;
}

export class FollowUpSubjectDto {
  @ApiProperty() name: string;
  @ApiProperty({ type: String, nullable: true, description: 'What it is about, in a few words' })
  about: string | null;
  @ApiProperty({ type: String, nullable: true }) phone: string | null;
  @ApiProperty({ type: String, nullable: true }) email: string | null;
}

/** A record someone goes back to: a message from the site, a booking. */
export class FollowUpDto extends FollowUpStateDto {
  @ApiProperty({ description: 'The record’s resource, as the permission catalog names it' })
  entityType: string;
  @ApiProperty({ format: 'uuid', description: 'The record’s id' }) entityId: string;
  @ApiProperty({ type: FollowUpSubjectDto, nullable: true, description: 'Null: it was deleted' })
  subject: FollowUpSubjectDto | null;
  @ApiProperty({ example: '/bookings/4b1c…', description: 'Its page in the web app' })
  page: string;
  @ApiProperty({
    type: Date,
    nullable: true,
    description: 'Since when it is followed; null for one nobody has done anything about',
  })
  openedAt: Date | null;
}

export class FollowUpCountsDto {
  @ApiProperty({ description: 'Today’s, and the late ones' }) now: number;
  @ApiProperty({ description: 'Of them, those whose day has gone by' }) late: number;
  @ApiProperty() coming: number;
  @ApiProperty({ description: 'With no day yet' }) unplanned: number;
}

/** What is left out stays as it is. */
export class UpdateFollowUpDto {
  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Who goes back to it (`GET /follow-ups/assignees`): they are told. Null: nobody',
  })
  @IsOptional()
  @IsUUID()
  assigneeId?: string | null;

  @ApiPropertyOptional({
    type: String,
    format: 'date',
    nullable: true,
    example: '2027-01-15',
    description: 'The day to go back to it: today or later. It opens again what was finished with',
  })
  @IsOptional()
  @Matches(CIVIL_DATE)
  @IsISO8601({ strict: true })
  dueOn?: string | null;

  @ApiPropertyOptional({ description: 'Finished with (true), or waiting again (false)' })
  @IsOptional()
  @IsBoolean()
  done?: boolean;
}

export class FollowUpAssigneeQueryDto extends UuidLookupQueryDto {
  @ApiPropertyOptional({
    type: String,
    maxLength: 100,
    description: 'Only those who may open this resource’s records; left out, anyone who follows up',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  entityType?: string;
}

export class FollowUpAssigneeOptionDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() label: string;
}

export const FOLLOW_UP_ENTRY_KINDS = [
  'note',
  'assigned',
  'unassigned',
  'planned',
  'unplanned',
  'done',
  'reopened',
] as const;
export type FollowUpEntryKind = (typeof FOLLOW_UP_ENTRY_KINDS)[number];

/** A line of a record's story: a note someone wrote, or something that was decided. */
export class FollowUpEntryDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: [...FOLLOW_UP_ENTRY_KINDS] }) kind: FollowUpEntryKind;
  @ApiProperty({ type: String, nullable: true, description: 'What the note says' })
  body: string | null;
  @ApiProperty({
    type: FollowUpPersonDto,
    nullable: true,
    description: 'assigned: who it was given to; null once their account is gone',
  })
  person: FollowUpPersonDto | null;
  @ApiProperty({ type: String, format: 'date', nullable: true, description: 'planned: its day' })
  day: string | null;
  @ApiProperty({
    type: FollowUpPersonDto,
    nullable: true,
    description: 'Null when the app did it, or once their account is gone',
  })
  author: FollowUpPersonDto | null;
  @ApiProperty() createdAt: Date;
}

export class CreateFollowUpNoteDto {
  @ApiProperty({ maxLength: 4000, example: 'اتصلت به، يفضّل موعدًا مسائيًا' })
  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  body: string;
}
