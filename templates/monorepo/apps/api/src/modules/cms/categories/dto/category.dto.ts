import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { SLUG_MAX_LENGTH } from '@rawasi/cms';
import { IsOmittable, SearchPaginationQueryDto, UuidLookupQueryDto } from '@rawasi/nest-common';
import { SUPPORTED_LOCALES, type Locale } from '@rawasi/shared';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const trimOrNull = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || null : value;

export class CreateCmsCategoryDto {
  @ApiProperty({ example: 'أخبار الشركة', maxLength: 100 })
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;

  @ApiPropertyOptional({
    description: 'Made from the name when left out',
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
  description?: string | null;

  @ApiPropertyOptional({ enum: [...SUPPORTED_LOCALES], default: 'ar' })
  @IsOptional()
  @IsIn(SUPPORTED_LOCALES)
  locale?: Locale;
}

/** A category's language never changes: its posts are in it. */
export class UpdateCmsCategoryDto extends PartialType(
  OmitType(CreateCmsCategoryDto, ['locale'] as const),
  { skipNullProperties: false },
) {}

export class CmsCategoryFilterDto extends SearchPaginationQueryDto {
  @ApiPropertyOptional({ enum: [...SUPPORTED_LOCALES] })
  @IsOptional()
  @IsIn(SUPPORTED_LOCALES)
  locale?: Locale;
}

export class CmsCategoryLookupQueryDto extends UuidLookupQueryDto {
  @ApiPropertyOptional({ enum: [...SUPPORTED_LOCALES] })
  @IsOptional()
  @IsIn(SUPPORTED_LOCALES)
  locale?: Locale;
}

export class CmsCategoryDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: [...SUPPORTED_LOCALES] }) locale: string;
  @ApiProperty() slug: string;
  @ApiProperty() name: string;
  @ApiProperty({ type: String, nullable: true }) description: string | null;
  @ApiProperty({ description: 'Posts filed under it, drafts included' }) postsCount: number;
  @ApiProperty({ description: 'Its address on the site' }) url: string;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}

export class CmsCategoryLookupDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty({ enum: [...SUPPORTED_LOCALES] }) locale: string;
}
