import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDefined,
  IsEmail,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
// rawasi:feature marketing
import { sentSource, type SentSource } from '@rawasi/marketing';
// rawasi:end marketing
import { IsOmittable } from '@rawasi/nest-common';
import { SUPPORTED_LOCALES, type Locale } from '@rawasi/shared';
// rawasi:feature marketing
import { SentSourceDto } from '../../../marketing/conversions/dto/source.dto';
// rawasi:end marketing
import { LocalizedTextDto } from '../../settings/dto/settings.dto';
import {
  FIELD_KINDS,
  FIELD_ROLES,
  FIELD_WIDTHS,
  FIELDS_MAX,
  OPTIONS_MAX,
  type FieldKind,
  type FieldRole,
  type FieldWidth,
} from '../form-fields';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

/** A text in both languages, there or null. */
const Words = (description: string) => (target: object, key: string) => {
  ApiPropertyOptional({ type: LocalizedTextDto, nullable: true, description })(target, key);
  IsOptional()(target, key);
  ValidateNested()(target, key);
  Type(() => LocalizedTextDto)(target, key);
};
/** A text in both languages that has to be there. */
const Text = (description: string) => (target: object, key: string) => {
  ApiProperty({ type: LocalizedTextDto, description })(target, key);
  IsDefined()(target, key);
  ValidateNested()(target, key);
  Type(() => LocalizedTextDto)(target, key);
};

export class FormOptionDto {
  @ApiProperty({ example: 'riyadh', description: 'What is sent when it is chosen' })
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  value: string;

  @Text('What the visitor reads') label: LocalizedTextDto;
}

export class FormFieldDto {
  @ApiProperty({ example: 'city', description: 'Its answer is sent as `answers.<id>`' })
  @Transform(trim)
  @IsString()
  @MaxLength(40)
  id: string;

  @ApiProperty({ enum: [...FIELD_KINDS] })
  @IsIn(FIELD_KINDS)
  kind: FieldKind;

  @Text('The question; a consent’s [words in brackets] lead to the site’s privacy page')
  label: LocalizedTextDto;

  @Words('A line under it') hint: LocalizedTextDto | null = null;

  @Words('An example inside the field') placeholder: LocalizedTextDto | null = null;

  @ApiProperty() @IsBoolean() required: boolean;

  @ApiPropertyOptional({ enum: [...FIELD_WIDTHS], default: 'full' })
  @IsOmittable()
  @IsIn(FIELD_WIDTHS)
  width: FieldWidth = 'full';

  @ApiPropertyOptional({ type: [FormOptionDto], description: 'What a choice is made from' })
  @IsOmittable()
  @IsArray()
  @ArrayMaxSize(OPTIONS_MAX)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => FormOptionDto)
  options: FormOptionDto[] = [];

  @ApiPropertyOptional({
    enum: [...FIELD_ROLES],
    nullable: true,
    type: String,
    description: 'A text question that is the sender’s name, or what the message is about',
  })
  @IsOptional()
  @IsIn(FIELD_ROLES)
  role: FieldRole | null = null;
}

export class CreateCmsFormDto {
  @ApiProperty({ maxLength: 120, description: 'What the team calls it' })
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name: string;

  @Words('Over it, where a page gives it no title of its own') title?: LocalizedTextDto | null;

  @ApiProperty({ type: [FormFieldDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(FIELDS_MAX)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => FormFieldDto)
  fields: FormFieldDto[];

  @Text('Its button’s words') button: LocalizedTextDto;

  @Text('Read once it is sent') thanks: LocalizedTextDto;

  @ApiPropertyOptional({
    type: [String],
    description: 'Who is emailed each answer; none: the site’s own address',
  })
  @IsOmittable()
  @IsArray()
  @ArrayMaxSize(10)
  @IsEmail({}, { each: true })
  notifyEmails?: string[];
}

export class UpdateCmsFormDto extends PartialType(CreateCmsFormDto, {
  skipNullProperties: false,
}) {}

/** A form in the list. */
export class CmsFormSummaryDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty() fieldsCount: number;
  @ApiProperty({ description: 'The messages it brought' }) messagesCount: number;
  @ApiProperty({ description: 'The contact page shows it' }) isContact: boolean;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}

export const USE_KINDS = ['contact', 'page', 'post'] as const;
export type UseKind = (typeof USE_KINDS)[number];

/** What shows a record of the site's (a form): why it cannot be deleted. */
export class CmsUseDto {
  @ApiProperty({ enum: [...USE_KINDS], description: '`contact`: the site’s contact page' })
  kind: UseKind;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) id: string | null;
  @ApiProperty({ type: String, nullable: true }) title: string | null;
  @ApiProperty({ enum: [...SUPPORTED_LOCALES], nullable: true, type: String })
  locale: string | null;
}

export class CmsFormDto extends CmsFormSummaryDto {
  @ApiProperty({ type: LocalizedTextDto, nullable: true }) title: LocalizedTextDto | null;
  @ApiProperty({ type: [FormFieldDto] }) fields: FormFieldDto[];
  @ApiProperty({ type: LocalizedTextDto }) button: LocalizedTextDto;
  @ApiProperty({ type: LocalizedTextDto }) thanks: LocalizedTextDto;
  @ApiProperty({ type: [String] }) notifyEmails: string[];
  @ApiProperty({ type: [CmsUseDto], description: 'What shows it: the first 20' })
  uses: CmsUseDto[];
}

export class CmsFormLookupDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
}

export class PublicFormOptionDto {
  @ApiProperty() value: string;
  @ApiProperty() label: string;
}
export class PublicFormFieldDto {
  @ApiProperty() id: string;
  @ApiProperty({ enum: [...FIELD_KINDS] }) kind: FieldKind;
  @ApiProperty() label: string;
  @ApiProperty({ type: String, nullable: true }) hint: string | null;
  @ApiProperty({ type: String, nullable: true }) placeholder: string | null;
  @ApiProperty() required: boolean;
  @ApiProperty({ enum: [...FIELD_WIDTHS] }) width: FieldWidth;
  @ApiProperty({ type: [PublicFormOptionDto] }) options: PublicFormOptionDto[];
  @ApiProperty({ enum: [...FIELD_ROLES], nullable: true, type: String }) role: FieldRole | null;
}
/** A form as the site draws it, in one language. */
export class PublicFormDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ type: String, nullable: true }) title: string | null;
  @ApiProperty({ type: [PublicFormFieldDto] }) fields: PublicFormFieldDto[];
  @ApiProperty() button: string;
  @ApiProperty() thanks: string;
}

/** A form's answers, and the page it stands on. */
export class SendCmsFormDto {
  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    example: { name: 'سارة', email: 'sara@example.com', days: ['sat', 'sun'] },
    description: 'Each answer by its question’s id: a text, or a list where many may be chosen',
  })
  @IsObject()
  answers: Record<string, unknown>;

  @ApiPropertyOptional({ format: 'uuid', description: 'The page it is sent from' })
  @IsOptional()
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
