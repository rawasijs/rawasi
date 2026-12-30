import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  // rawasi:feature marketing
  IsObject,
  // rawasi:end marketing
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateBy,
  ValidateIf,
  type ValidationArguments,
} from 'class-validator';
// rawasi:feature marketing
import {
  MARKETING_CHANNELS,
  sentSource,
  type MarketingChannel,
  type SentSource,
} from '@rawasi/marketing';
// rawasi:end marketing
import { IsPhone, SearchPaginationQueryDto } from '@rawasi/nest-common';
import { SUPPORTED_LOCALES, type Locale } from '@rawasi/shared';
// rawasi:feature marketing
import { SentSourceDto, SourceDto } from '../../../marketing/conversions/dto/source.dto';
// rawasi:end marketing
// rawasi:feature follow-ups
import { FollowUpStateDto } from '../../../follow-ups/dto/follow-up.dto';
// rawasi:end follow-ups
import { FIELD_KINDS, type FieldKind } from '../../forms/form-fields';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const trimOrUndefined = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || undefined : value;

/** A page's own form takes whatever is written; the contact page asks for five letters at least. */
const IsLongEnough = () =>
  ValidateBy({
    name: 'minLength',
    validator: {
      validate: (value: unknown, at?: ValidationArguments) =>
        typeof value === 'string' &&
        value.length >= ((at?.object as CreateCmsMessageDto).pageId ? 1 : 5),
      defaultMessage: () => 'body must be longer than or equal to 5 characters',
    },
  });

/** What a visitor sends from the site: its contact page, or a form of a page's own (`pageId`). */
export class CreateCmsMessageDto {
  @ApiProperty({ example: 'سارة', maxLength: 100 })
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name: string;

  @ApiPropertyOptional({ maxLength: 200, description: 'This or `mobile`: a way to answer' })
  @IsOptional()
  @Transform(trimOrUndefined)
  @IsEmail()
  @MaxLength(200)
  email?: string;

  @ApiPropertyOptional({
    example: '0551234567',
    description: 'A Saudi mobile as people type it, or another country’s with its code (+971…)',
  })
  @IsOptional()
  @Transform(trimOrUndefined)
  @IsPhone()
  mobile?: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @Transform(trimOrUndefined)
  @IsString()
  @MaxLength(200)
  subject?: string;

  @ApiPropertyOptional({
    maxLength: 5000,
    description:
      'Five letters at least from the contact page; a page’s own form may ask for none of it',
  })
  @Transform(trimOrUndefined)
  @ValidateIf((dto: CreateCmsMessageDto) => dto.body !== undefined || !dto.pageId)
  @IsString()
  @IsLongEnough()
  @MaxLength(5000)
  body?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'The page whose own form it is sent from' })
  @IsOptional()
  @Transform(trimOrUndefined)
  @IsUUID()
  pageId?: string;

  @ApiPropertyOptional({ enum: [...SUPPORTED_LOCALES], default: 'ar' })
  @IsOptional()
  @IsIn(SUPPORTED_LOCALES)
  locale?: Locale;

  @ApiPropertyOptional({ description: 'Leave empty: a field only robots fill' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  website?: string;
  // rawasi:feature marketing

  /** Whatever is wrong in it is left out: nobody's message is refused over its advert. */
  @ApiPropertyOptional({ type: SentSourceDto, description: 'Where the visitor came from' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => sentSource(value))
  @IsObject()
  source?: SentSource;
  // rawasi:end marketing
}

/** What the site is answered: the message's number, by which an advert's platform is told of it. */
export class CmsMessageReceivedDto {
  @ApiProperty({ format: 'uuid' }) id: string;
}

export const MESSAGE_STATUSES = ['new', 'read'] as const;

export class CmsMessageFilterDto extends SearchPaginationQueryDto {
  @ApiPropertyOptional({ enum: [...MESSAGE_STATUSES] })
  @IsOptional()
  @IsIn(MESSAGE_STATUSES)
  status?: (typeof MESSAGE_STATUSES)[number];

  @ApiPropertyOptional({ format: 'uuid', description: 'Those sent from this page’s own form' })
  @IsOptional()
  @IsUUID()
  pageId?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Those that answer this form' })
  @IsOptional()
  @IsUUID()
  formId?: string;
  // rawasi:feature marketing

  @ApiPropertyOptional({ enum: [...MARKETING_CHANNELS], description: 'Those who came by it' })
  @IsOptional()
  @IsIn(MARKETING_CHANNELS)
  channel?: MarketingChannel;
  // rawasi:end marketing
}

export class UpdateCmsMessageDto {
  @ApiProperty({ description: 'Read, or back to new' })
  @IsBoolean()
  read: boolean;
}

/** A page by its name. */
export class CmsMessagePageDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() title: string;
}

/** A form of the staff's by its name. */
export class CmsMessageFormDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
}

export class CmsMessageAnswerDto {
  @ApiProperty({ example: 'city' }) field: string;
  @ApiProperty({ enum: [...FIELD_KINDS] }) kind: FieldKind;
  @ApiProperty({ description: 'As it was asked' }) label: string;
  @ApiProperty() value: string;
}

export class CmsMessageDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty({ type: String, nullable: true }) email: string | null;
  @ApiProperty({ type: String, nullable: true }) mobile: string | null;
  @ApiProperty({ type: String, nullable: true }) subject: string | null;
  @ApiProperty({ description: 'Empty from a page’s form that asks for a name and a number alone' })
  body: string;
  @ApiProperty({ enum: [...SUPPORTED_LOCALES] }) locale: string;
  @ApiProperty({
    type: CmsMessagePageDto,
    nullable: true,
    description: 'The page whose own form it was sent from; null from the contact page',
  })
  page: CmsMessagePageDto | null;
  @ApiProperty({
    type: CmsMessageFormDto,
    nullable: true,
    description: 'The form of the staff’s it answers; null from the site’s own',
  })
  form: CmsMessageFormDto | null;
  @ApiProperty({ type: [CmsMessageAnswerDto], description: 'Its form’s answers, in their order' })
  answers: CmsMessageAnswerDto[];
  // rawasi:feature marketing
  @ApiProperty({
    type: SourceDto,
    nullable: true,
    description: 'Where whoever sent it came from; null when it was not kept',
  })
  source: SourceDto | null;
  // rawasi:end marketing
  // rawasi:feature follow-ups
  @ApiProperty({
    type: FollowUpStateDto,
    nullable: true,
    description: 'Who goes back to it, and when; null for one nobody has done anything about',
  })
  followUp: FollowUpStateDto | null;
  // rawasi:end follow-ups
  @ApiProperty({ type: Date, nullable: true, description: 'Null while it is new' })
  readAt: Date | null;
  @ApiProperty() createdAt: Date;
}
