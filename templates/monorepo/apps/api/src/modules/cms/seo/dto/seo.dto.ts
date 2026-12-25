import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { BUSINESS_DAYS, ORGANIZATION_TYPES, type BusinessDay } from '@rawasi/cms';
import { PaginationQueryDto } from '@rawasi/nest-common';
import { SUPPORTED_LOCALES, type Locale } from '@rawasi/shared';
import { Code } from '../../common/code.decorator';

/** A time of day, 24 hours. */
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

const trimOrNull = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || null : value;
/** A verification code, or the whole `<meta>` tag a search engine gives to paste. */
const Verification = (shape: RegExp, example: string) =>
  Code({ shape, example }, (pasted) =>
    (/content\s*=\s*["']([^"']+)["']/i.exec(pasted)?.[1] ?? pasted).trim(),
  );

export class SeoVerificationDto {
  @Verification(/^[\w-]{10,100}$/, 'a1B2c3-D4e5') google?: string | null;
  @Verification(/^[0-9A-F]{16,64}$/i, '0123456789ABCDEF') bing?: string | null;
  @Verification(/^[\w-]{10,64}$/, 'abc123def456') meta?: string | null;
  @Verification(/^[\w-]{10,64}$/, '0123456789abcdef') pinterest?: string | null;
}

export class BusinessHoursDto {
  @ApiProperty({ enum: [...BUSINESS_DAYS], isArray: true, example: ['Sa', 'Su', 'Mo'] })
  @IsArray()
  @ArrayMaxSize(7)
  @IsIn(BUSINESS_DAYS, { each: true })
  days: BusinessDay[];

  @ApiProperty({ example: '07:00' }) @Matches(HHMM) opens: string;
  @ApiProperty({ example: '01:00', description: 'Before `opens`: after midnight' })
  @Matches(HHMM)
  closes: string;
}

export class GeoPointDto {
  @ApiProperty({ example: 24.7136 }) @IsNumber() @Min(-90) @Max(90) lat: number;
  @ApiProperty({ example: 46.6753 }) @IsNumber() @Min(-180) @Max(180) lng: number;
}

/** Where a business is and when it is open: told to search engines for a business people visit. */
export class BusinessDetailsDto {
  @ApiProperty({ type: [BusinessHoursDto] })
  @IsArray()
  @ArrayMaxSize(14)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => BusinessHoursDto)
  hours: BusinessHoursDto[];

  @ApiPropertyOptional({ type: GeoPointDto, nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => GeoPointDto)
  geo?: GeoPointDto | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: '$$' })
  @IsOptional()
  @Transform(trimOrNull)
  @IsString()
  @MaxLength(30)
  priceRange?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'الرياض' })
  @IsOptional()
  @Transform(trimOrNull)
  @IsString()
  @MaxLength(80)
  city?: string | null;
}

/** What search engines need to know of the whole site. */
export class CmsSeoSettingsDto {
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: '{title} | {site}',
    description: 'Null: {title} | {site}',
  })
  @IsOptional()
  @Transform(trimOrNull)
  @IsString()
  @MaxLength(100)
  @Matches(/\{title\}/, { message: 'Keep {title} in the pattern' })
  titlePattern?: string | null;

  @ApiProperty({ enum: [...ORGANIZATION_TYPES], description: 'What the site’s owner is' })
  @IsIn(ORGANIZATION_TYPES)
  organizationType: (typeof ORGANIZATION_TYPES)[number];

  @ApiProperty({ description: 'The whole site out of search engines (before a launch)' })
  @IsBoolean()
  hideSite: boolean;

  @ApiProperty({ description: 'Asks the robots that train AI models to stay out' })
  @IsBoolean()
  blockAi: boolean;

  @ApiProperty({ description: 'Tells search engines at once of each page published or changed' })
  @IsBoolean()
  indexNow: boolean;

  @ApiProperty({ type: SeoVerificationDto })
  @ValidateNested()
  @Type(() => SeoVerificationDto)
  verification: SeoVerificationDto;

  @ApiProperty({ type: BusinessDetailsDto })
  @ValidateNested()
  @Type(() => BusinessDetailsDto)
  business: BusinessDetailsDto;
}

export class CmsSeoQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: [...SUPPORTED_LOCALES] })
  @IsOptional()
  @IsIn(SUPPORTED_LOCALES)
  locale?: Locale;
}

export class SeoCheckDto {
  @ApiProperty({ example: 'TITLE_SHORT', description: 'A code the admin has words for' })
  code: string;
  @ApiProperty({ enum: ['bad', 'warn', 'good'] }) level: 'bad' | 'warn' | 'good';
  @ApiPropertyOptional() count?: number;
}

export class SeoEntryDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: ['page', 'post'] }) kind: 'page' | 'post';
  @ApiProperty({ enum: [...SUPPORTED_LOCALES] }) locale: string;
  @ApiProperty() title: string;
  @ApiProperty({ description: 'Its path on the site' }) path: string;
  @ApiProperty({ description: 'Out of 100' }) score: number;
  @ApiProperty({ type: [SeoCheckDto], description: 'What it lacks, the most pressing first' })
  problems: SeoCheckDto[];
}

/** The site's published entries, the weakest first, and how they do together. */
export class CmsSeoHealthDto {
  @ApiProperty({ type: [SeoEntryDto] }) data: SeoEntryDto[];
  @ApiProperty() total: number;
  @ApiProperty({ description: 'Their average score' }) score: number;
  @ApiProperty({ description: 'How many are below 80' }) weak: number;
}
