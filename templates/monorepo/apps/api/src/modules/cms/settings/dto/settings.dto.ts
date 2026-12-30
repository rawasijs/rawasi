import { mapAddressIn } from '@rawasi/cms';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDefined,
  IsEmail,
  IsObject,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { IsSaudiMobile } from '@rawasi/nest-common';
import { MediaRefDto } from '../../common/content.dto';
import { IsMapAddress } from '../../look/is-map-address';
import { OFFICES_MAX } from '../offices';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const trimOrNull = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || null : value;
const URL_RULE = { protocols: ['https', 'http'], require_protocol: true };

/** A text in both languages: Arabic is required, English falls back to it. */
export class LocalizedTextDto {
  @ApiProperty({ example: 'رواسي' })
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  ar: string;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'Rawasi' })
  @IsOptional()
  @Transform(trimOrNull)
  @IsString()
  @MaxLength(500)
  en?: string | null;
}

/** An empty field is no link. */
const blankIsNone = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || undefined : value;

/** The site's accounts, an address each (an empty one is none). */
export class SocialLinksDto {
  @ApiPropertyOptional({ example: 'https://x.com/example' })
  @IsOptional()
  @Transform(blankIsNone)
  @IsUrl(URL_RULE)
  x?: string;

  @ApiPropertyOptional() @IsOptional() @Transform(blankIsNone) @IsUrl(URL_RULE) instagram?: string;
  @ApiPropertyOptional() @IsOptional() @Transform(blankIsNone) @IsUrl(URL_RULE) snapchat?: string;
  @ApiPropertyOptional() @IsOptional() @Transform(blankIsNone) @IsUrl(URL_RULE) tiktok?: string;
  @ApiPropertyOptional() @IsOptional() @Transform(blankIsNone) @IsUrl(URL_RULE) linkedin?: string;
  @ApiPropertyOptional() @IsOptional() @Transform(blankIsNone) @IsUrl(URL_RULE) youtube?: string;
  @ApiPropertyOptional() @IsOptional() @Transform(blankIsNone) @IsUrl(URL_RULE) facebook?: string;
}

/** One of the offices, or branches, opened on Google Maps. */
export class CmsOfficeDto {
  @ApiProperty({ type: LocalizedTextDto, description: 'As people call it: «فرع الرياض»' })
  @IsDefined()
  @ValidateNested()
  @Type(() => LocalizedTextDto)
  name: LocalizedTextDto;

  @ApiPropertyOptional({ type: LocalizedTextDto, nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => LocalizedTextDto)
  address?: LocalizedTextDto | null;

  @ApiProperty({
    description:
      'Its place on Google Maps: a link shared from it, or the code it gives under «Embed a map»',
    example: 'https://maps.app.goo.gl/…',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? mapAddressIn(value) : value,
  )
  @IsMapAddress()
  @MaxLength(2000)
  mapUrl: string;

  @ApiPropertyOptional({ type: String, nullable: true, example: '0112345678' })
  @IsOptional()
  @Transform(trimOrNull)
  @IsString()
  @MaxLength(30)
  phone?: string | null;
}

/** The whole of the site's details: what is left out is cleared, but for the logo and the offices. */
export class UpdateCmsSettingsDto {
  @ApiProperty({ type: LocalizedTextDto, description: 'The site’s name' })
  @ValidateNested()
  @Type(() => LocalizedTextDto)
  name: LocalizedTextDto;

  @ApiPropertyOptional({
    type: LocalizedTextDto,
    nullable: true,
    description: 'One line under the name',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => LocalizedTextDto)
  tagline?: LocalizedTextDto | null;

  @ApiPropertyOptional({
    type: LocalizedTextDto,
    nullable: true,
    description: 'For search engines and link previews',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => LocalizedTextDto)
  description?: LocalizedTextDto | null;

  @ApiPropertyOptional({ type: LocalizedTextDto, nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => LocalizedTextDto)
  address?: LocalizedTextDto | null;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true, description: 'An image' })
  @IsOptional()
  @IsUUID()
  logoId?: string | null;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'An Arabic page the home page shows (the English home shows its translation)',
  })
  @IsOptional()
  @IsUUID()
  homePageId?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Contact messages are emailed here',
  })
  @IsOptional()
  @Transform(trimOrNull)
  @IsEmail()
  @MaxLength(200)
  email?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: '920000000' })
  @IsOptional()
  @Transform(trimOrNull)
  @IsString()
  @MaxLength(30)
  phone?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: '0551234567',
    description: 'Stored +9665…',
  })
  @IsOptional()
  @IsSaudiMobile()
  whatsapp?: string | null;

  @ApiPropertyOptional({ type: SocialLinksDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => SocialLinksDto)
  social?: SocialLinksDto;

  @ApiPropertyOptional({
    type: [CmsOfficeDto],
    maxItems: OFFICES_MAX,
    description: 'The offices, in the order shown; left out, they stay as they are',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(OFFICES_MAX)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => CmsOfficeDto)
  offices?: CmsOfficeDto[];
}

export class HomePageRefDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() title: string;
  @ApiProperty() slug: string;
}

export class CmsSettingsDto {
  @ApiProperty({ type: LocalizedTextDto }) name: LocalizedTextDto;
  @ApiProperty({ type: LocalizedTextDto, nullable: true }) tagline: LocalizedTextDto | null;
  @ApiProperty({ type: LocalizedTextDto, nullable: true }) description: LocalizedTextDto | null;
  @ApiProperty({ type: LocalizedTextDto, nullable: true }) address: LocalizedTextDto | null;
  @ApiProperty({ type: MediaRefDto, nullable: true }) logo: MediaRefDto | null;
  @ApiProperty({ type: HomePageRefDto, nullable: true }) homePage: HomePageRefDto | null;
  @ApiProperty({ type: String, nullable: true }) email: string | null;
  @ApiProperty({ type: String, nullable: true }) phone: string | null;
  @ApiProperty({ type: String, nullable: true }) whatsapp: string | null;
  @ApiProperty({ type: SocialLinksDto }) social: SocialLinksDto;
  @ApiProperty({ type: [CmsOfficeDto] }) offices: CmsOfficeDto[];
  @ApiProperty({ description: 'The public site’s address (SITE_URL)' }) siteUrl: string;
  @ApiProperty({ type: Date, nullable: true, description: 'Null while never saved' })
  updatedAt: Date | null;
}
