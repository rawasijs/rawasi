import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { IsSaudiMobile, SearchPaginationQueryDto } from '@rawasi/nest-common';
import { SUPPORTED_LOCALES, type Locale } from '@rawasi/shared';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const trimOrUndefined = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || undefined : value;

/** What a visitor sends from the site's contact form. */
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

  @ApiPropertyOptional({ example: '0551234567', description: 'A Saudi mobile, stored +9665…' })
  @IsOptional()
  @Transform(trimOrUndefined)
  @IsSaudiMobile()
  mobile?: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @Transform(trimOrUndefined)
  @IsString()
  @MaxLength(200)
  subject?: string;

  @ApiProperty({ minLength: 5, maxLength: 5000 })
  @Transform(trim)
  @IsString()
  @MinLength(5)
  @MaxLength(5000)
  body: string;

  @ApiPropertyOptional({ enum: [...SUPPORTED_LOCALES], default: 'ar' })
  @IsOptional()
  @IsIn(SUPPORTED_LOCALES)
  locale?: Locale;

  @ApiPropertyOptional({ description: 'Leave empty: a field only robots fill' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  website?: string;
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
}

export class UpdateCmsMessageDto {
  @ApiProperty({ description: 'Read, or back to new' })
  @IsBoolean()
  read: boolean;
}

export class CmsMessageDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty({ type: String, nullable: true }) email: string | null;
  @ApiProperty({ type: String, nullable: true }) mobile: string | null;
  @ApiProperty({ type: String, nullable: true }) subject: string | null;
  @ApiProperty() body: string;
  @ApiProperty({ enum: [...SUPPORTED_LOCALES] }) locale: string;
  @ApiProperty({ type: Date, nullable: true, description: 'Null while it is new' })
  readAt: Date | null;
  @ApiProperty() createdAt: Date;
}
