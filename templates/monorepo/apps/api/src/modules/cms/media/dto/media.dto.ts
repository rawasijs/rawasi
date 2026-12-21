import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { SearchPaginationQueryDto } from '@rawasi/nest-common';
import { MediaRefDto } from '../../common/content.dto';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export const MEDIA_KINDS = ['image', 'film', 'visual', 'document'] as const;

export class CmsMediaFilterDto extends SearchPaginationQueryDto {
  @ApiPropertyOptional({
    enum: [...MEDIA_KINDS],
    description: 'Images, films, `visual` (both), or documents (PDF)',
  })
  @IsOptional()
  @IsIn(MEDIA_KINDS)
  kind?: (typeof MEDIA_KINDS)[number];
}

/** The form fields sent with an upload, beside `file`. */
export class UploadCmsMediaDto {
  @ApiPropertyOptional({ maxLength: 300 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(300)
  alt?: string;

  @ApiPropertyOptional({ description: 'Default: the file’s own name', maxLength: 200 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(200)
  name?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'A film’s first frame, an image uploaded' })
  @IsOptional()
  @IsUUID()
  posterId?: string;
}

export class UpdateCmsMediaDto {
  @ApiPropertyOptional({ maxLength: 300 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(300)
  alt?: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name?: string;
}

export class CmsMediaDto extends MediaRefDto {
  @ApiProperty({ description: 'Bytes' }) size: number;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}
