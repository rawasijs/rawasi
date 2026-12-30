import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';
import { PUBLISH_STATES, type PublishState } from '@rawasi/cms';
import { IsOmittable, SearchPaginationQueryDto } from '@rawasi/nest-common';
import { SUPPORTED_LOCALES, type Locale } from '@rawasi/shared';
import { TAG_MAX_LENGTH, TAGS_MAX } from '../../common/cms.constants';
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
import { ContentInputDto } from '../../pages/dto/page.dto';

const bool = ({ value }: { value: unknown }) =>
  value === 'true' ? true : value === 'false' ? false : value;

/** What a post is written with: a page's fields, its category, tags and flag. */
export class PostInputDto extends ContentInputDto {
  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  categoryId?: string | null;

  @ApiPropertyOptional({ type: [String], maxItems: TAGS_MAX, example: ['رؤية 2030'] })
  @IsOmittable()
  @IsArray()
  @ArrayMaxSize(TAGS_MAX)
  @IsString({ each: true })
  @MaxLength(TAG_MAX_LENGTH, { each: true })
  tags?: string[];

  @ApiPropertyOptional({ description: 'Shown first on the home page' })
  @IsOmittable()
  @IsBoolean()
  featured?: boolean;
}

export class CreateCmsPostDto extends PostInputDto {
  @ApiPropertyOptional({ enum: [...SUPPORTED_LOCALES], default: 'ar' })
  @IsOptional()
  @IsIn(SUPPORTED_LOCALES)
  locale?: Locale;
}

export class UpdateCmsPostDto extends PartialType(PostInputDto, { skipNullProperties: false }) {
  @ApiProperty({ description: 'The version that was opened: a newer one refuses the save' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  version: number;
}

export class CmsPostFilterDto extends SearchPaginationQueryDto {
  @ApiPropertyOptional({ enum: [...SUPPORTED_LOCALES] })
  @IsOptional()
  @IsIn(SUPPORTED_LOCALES)
  locale?: Locale;

  @ApiPropertyOptional({ enum: [...PUBLISH_STATES] })
  @IsOptional()
  @IsIn(PUBLISH_STATES)
  state?: PublishState;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(TAG_MAX_LENGTH)
  tag?: string;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @Transform(bool)
  @IsBoolean()
  featured?: boolean;
}

export class CategoryRefDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty() slug: string;
}

/** A post in the list: no body. */
export class CmsPostSummaryDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: [...SUPPORTED_LOCALES] }) locale: string;
  @ApiProperty() slug: string;
  @ApiProperty() title: string;
  @ApiProperty(STATUS_PROPERTY) status: string;
  @ApiProperty(STATE_PROPERTY) state: string;
  @ApiProperty({ type: Date, nullable: true }) publishedAt: Date | null;
  @ApiProperty({ type: CategoryRefDto, nullable: true }) category: CategoryRefDto | null;
  @ApiProperty({ type: [String] }) tags: string[];
  @ApiProperty() featured: boolean;
  @ApiProperty({ type: MediaRefDto, nullable: true }) cover: MediaRefDto | null;
  @ApiProperty({ type: PersonRefDto, nullable: true }) author: PersonRefDto | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) translationOfId: string | null;
  @ApiProperty({
    description: 'The same post in other languages',
    enum: [...SUPPORTED_LOCALES],
    isArray: true,
  })
  translatedTo: string[];
  @ApiProperty({ description: 'Its path on the site' }) path: string;
  @ApiProperty({ description: 'Its address on the site' }) url: string;
  @ApiProperty({ type: PersonRefDto, nullable: true }) updatedBy: PersonRefDto | null;
  @ApiProperty() updatedAt: Date;
}

export class CmsPostDto extends CmsPostSummaryDto {
  @ApiProperty({ type: String, nullable: true }) summary: string | null;
  @ApiBlocks() blocks: BlockDto[];
  @ApiProperty({ type: [MediaRefDto], description: 'The images its blocks show' })
  media: MediaRefDto[];
  @ApiProperty({
    type: [LinkTargetDto],
    description: 'The pages of the site its blocks lead to, each once',
  })
  links: LinkTargetDto[];
  @ApiProperty({ type: String, nullable: true }) seoTitle: string | null;
  @ApiProperty({ type: String, nullable: true }) seoDescription: string | null;
  @ApiProperty() noindex: boolean;
  @ApiProperty() readingMinutes: number;
  @ApiProperty({ type: TranslationRefDto, nullable: true })
  translationOf: TranslationRefDto | null;
  @ApiProperty({ type: [TranslationRefDto] }) translations: TranslationRefDto[];
  @ApiProperty({ description: 'Send it back with a change' }) version: number;
  @ApiProperty() createdAt: Date;
}
