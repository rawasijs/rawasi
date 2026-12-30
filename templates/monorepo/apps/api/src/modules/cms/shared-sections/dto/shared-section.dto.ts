import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { IsOmittable, SearchPaginationQueryDto, UuidLookupQueryDto } from '@rawasi/nest-common';
import { SUPPORTED_LOCALES, type Locale } from '@rawasi/shared';
import { MediaRefDto, PersonRefDto, SectionBlockDto } from '../../common/content.dto';
import { CmsUseDto } from '../../common/use.dto';
import { LinkTargetDto } from '../../links/dto/link.dto';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CmsSharedSectionFilterDto extends SearchPaginationQueryDto {
  @ApiPropertyOptional({ enum: [...SUPPORTED_LOCALES] })
  @IsOptional()
  @IsIn(SUPPORTED_LOCALES)
  locale?: Locale;
}

export class CmsSharedSectionLookupQueryDto extends UuidLookupQueryDto {
  @ApiPropertyOptional({ enum: [...SUPPORTED_LOCALES] })
  @IsOptional()
  @IsIn(SUPPORTED_LOCALES)
  locale?: Locale;
}

export class CreateCmsSharedSectionDto {
  @ApiProperty({ maxLength: 120, example: 'دعوة للتواصل', description: 'What the team calls it' })
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name: string;

  @ApiPropertyOptional({ enum: [...SUPPORTED_LOCALES], default: 'ar' })
  @IsOptional()
  @IsIn(SUPPORTED_LOCALES)
  locale?: Locale;

  /** Checked as a page's own sections are (`checkBlocks`), not field by field. */
  @ApiProperty({
    type: SectionBlockDto,
    description: 'A section of any type but `shared`; when it shows is each page’s to say',
  })
  @IsObject()
  block: SectionBlockDto;
}

export class UpdateCmsSharedSectionDto {
  @ApiPropertyOptional({ maxLength: 120 })
  @IsOmittable()
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional({ type: SectionBlockDto })
  @IsOmittable()
  @IsObject()
  block?: SectionBlockDto;

  @ApiProperty({ description: 'The version that was opened: a newer one refuses the save' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  version: number;
}

export class CmsSharedSectionSummaryDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty({ enum: [...SUPPORTED_LOCALES] }) locale: string;
  @ApiProperty({ example: 'action', description: 'The section’s type' }) section: string;
  @ApiProperty({ type: PersonRefDto, nullable: true }) updatedBy: PersonRefDto | null;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}

export class CmsSharedSectionDto extends CmsSharedSectionSummaryDto {
  @ApiProperty({ type: SectionBlockDto }) block: SectionBlockDto;
  @ApiProperty({ type: [MediaRefDto], description: 'The files it shows' }) media: MediaRefDto[];
  @ApiProperty({ type: [LinkTargetDto], description: 'The pages of the site it leads to' })
  links: LinkTargetDto[];
  @ApiProperty({ type: [CmsUseDto], description: 'What shows it: the first 20' })
  uses: CmsUseDto[];
  @ApiProperty({ description: 'Send it back with a change' }) version: number;
}

export class CmsSharedSectionLookupDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty({ enum: [...SUPPORTED_LOCALES] }) locale: string;
}
