import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { PUBLISH_STATES, SLUG_MAX_LENGTH, type Block, type PublishState } from '@rawasi/cms';
import { IsOmittable, SearchPaginationQueryDto, UuidLookupQueryDto } from '@rawasi/nest-common';
import { SUPPORTED_LOCALES, type Locale } from '@rawasi/shared';
import { PAGE_FRAMES, type PageFrame } from '../../common/cms.constants';
import {
  ApiBlocks,
  MediaRefDto,
  PersonRefDto,
  STATE_PROPERTY,
  STATUS_PROPERTY,
  TranslationRefDto,
  type BlockDto,
} from '../../common/content.dto';
import { LinkTargetDto } from '../../links/dto/link.dto';

const FRAME_PROPERTY = {
  enum: [...PAGE_FRAMES],
  description:
    'What of the site stands around it: all of it, a bar and the rights line, or nothing (a page a campaign opens)',
};
const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
/** An optional text: trimmed, and empty means none. */
const trimOrNull = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || null : value;

/** What a page (or a post) is written with. */
export class ContentInputDto {
  @ApiProperty({ example: 'من نحن', maxLength: 200 })
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title: string;

  @ApiPropertyOptional({
    description: 'Its address (`من-نحن`); made from the title when left out',
    maxLength: SLUG_MAX_LENGTH,
  })
  @IsOmittable()
  @Transform(trim)
  @IsString()
  @MaxLength(SLUG_MAX_LENGTH)
  slug?: string;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 500 })
  @IsOptional()
  @Transform(trimOrNull)
  @IsString()
  @MaxLength(500)
  summary?: string | null;

  @ApiBlocks({ required: false })
  @IsOmittable()
  @IsArray()
  blocks?: BlockDto[] | Block[];

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 200 })
  @IsOptional()
  @Transform(trimOrNull)
  @IsString()
  @MaxLength(200)
  seoTitle?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 300 })
  @IsOptional()
  @Transform(trimOrNull)
  @IsString()
  @MaxLength(300)
  seoDescription?: string | null;

  @ApiPropertyOptional({ default: false, description: 'Kept out of search engines' })
  @IsOmittable()
  @IsBoolean()
  noindex?: boolean;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true, description: 'An image' })
  @IsOptional()
  @IsUUID()
  coverId?: string | null;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'The entry in the other language this one translates',
  })
  @IsOptional()
  @IsUUID()
  translationOfId?: string | null;
}

/** What a page has besides: what stands around it. */
export class PageInputDto extends ContentInputDto {
  @ApiPropertyOptional({ ...FRAME_PROPERTY, default: 'site' })
  @IsOmittable()
  @IsIn(PAGE_FRAMES)
  frame?: PageFrame;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: SLUG_MAX_LENGTH,
    description: 'The address it is under (`services`: `/services/<slug>`); empty: none',
  })
  @IsOptional()
  @Transform(trimOrNull)
  @IsString()
  @MaxLength(SLUG_MAX_LENGTH)
  folder?: string | null;
}

export class CreateCmsPageDto extends PageInputDto {
  @ApiPropertyOptional({ enum: [...SUPPORTED_LOCALES], default: 'ar' })
  @IsOptional()
  @IsIn(SUPPORTED_LOCALES)
  locale?: Locale;
}

export class UpdateCmsPageDto extends PartialType(PageInputDto, { skipNullProperties: false }) {
  @ApiProperty({ description: 'The version that was opened: a newer one refuses the save' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  version: number;
}

export class CmsPageFilterDto extends SearchPaginationQueryDto {
  @ApiPropertyOptional({ enum: [...SUPPORTED_LOCALES] })
  @IsOptional()
  @IsIn(SUPPORTED_LOCALES)
  locale?: Locale;

  @ApiPropertyOptional({ enum: [...PUBLISH_STATES] })
  @IsOptional()
  @IsIn(PUBLISH_STATES)
  state?: PublishState;
  // rawasi:feature marketing

  @ApiPropertyOptional({
    description: 'true: the campaigns’ pages alone; false: the site’s own alone',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  campaign?: boolean;
  // rawasi:end marketing
}

export class CmsEntryLookupQueryDto extends UuidLookupQueryDto {
  @ApiPropertyOptional({ enum: [...SUPPORTED_LOCALES] })
  @IsOptional()
  @IsIn(SUPPORTED_LOCALES)
  locale?: Locale;
}

/** A page in the list: no body. */
export class CmsPageSummaryDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: [...SUPPORTED_LOCALES] }) locale: string;
  @ApiProperty() slug: string;
  @ApiProperty({ type: String, nullable: true, description: 'The address it is under' })
  folder: string | null;
  @ApiProperty({ description: 'Its path on the site, `/services/<slug>` in a folder' })
  path: string;
  @ApiProperty() title: string;
  @ApiProperty(STATUS_PROPERTY) status: string;
  @ApiProperty(STATE_PROPERTY) state: string;
  @ApiProperty({ type: Date, nullable: true }) publishedAt: Date | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) translationOfId: string | null;
  @ApiProperty({
    description: 'The same page in other languages',
    enum: [...SUPPORTED_LOCALES],
    isArray: true,
  })
  translatedTo: string[];
  @ApiProperty({ description: 'Its address on the site' }) url: string;
  @ApiProperty({ description: 'The page the home page shows, or its translation' }) isHome: boolean;
  @ApiProperty({ type: PersonRefDto, nullable: true }) updatedBy: PersonRefDto | null;
  @ApiProperty() updatedAt: Date;
}

export class CmsPageDto extends CmsPageSummaryDto {
  @ApiProperty({ type: String, nullable: true }) summary: string | null;
  @ApiBlocks() blocks: BlockDto[];
  @ApiProperty({ type: [MediaRefDto], description: 'The images its blocks show' })
  media: MediaRefDto[];
  @ApiProperty({
    type: [LinkTargetDto],
    description: 'The pages of the site its blocks lead to, each once',
  })
  links: LinkTargetDto[];
  @ApiProperty(FRAME_PROPERTY) frame: PageFrame;
  @ApiProperty({ type: String, nullable: true }) seoTitle: string | null;
  @ApiProperty({ type: String, nullable: true }) seoDescription: string | null;
  @ApiProperty() noindex: boolean;
  @ApiProperty({ type: MediaRefDto, nullable: true }) cover: MediaRefDto | null;
  @ApiProperty({ type: TranslationRefDto, nullable: true })
  translationOf: TranslationRefDto | null;
  @ApiProperty({ type: [TranslationRefDto] }) translations: TranslationRefDto[];
  @ApiProperty({ description: 'Send it back with a change' }) version: number;
  @ApiProperty() createdAt: Date;
}

export class CmsEntryLookupDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() title: string;
  @ApiProperty({ enum: [...SUPPORTED_LOCALES] }) locale: string;
  @ApiProperty() slug: string;
  @ApiProperty({ description: 'Its path on the site, for a menu link' }) path: string;
}
