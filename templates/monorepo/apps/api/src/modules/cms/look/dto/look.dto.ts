import { ApiProperty, ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDefined,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { mapAddressIn } from '@rawasi/cms';
import { MediaRefDto } from '../../common/content.dto';
import { LinkTargetDto } from '../../links/dto/link.dto';
import { LocalizedTextDto } from '../../settings/dto/settings.dto';
import { IsMapAddress } from '../is-map-address';

/** The faces a site may be set in: each has Arabic and Latin, and is on Google Fonts. */
export const SITE_FONTS = [
  'IBM Plex Sans Arabic',
  'Readex Pro',
  'Cairo',
  'Tajawal',
  'Almarai',
  'Alexandria',
  'Rubik',
  'Changa',
  'El Messiri',
  'Baloo Bhaijaan 2',
  'Noto Kufi Arabic',
  'Noto Naskh Arabic',
] as const;
export const CORNERS = ['sharp', 'soft', 'round'] as const;
export const BAR_GROUNDS = ['light', 'dark', 'brand'] as const;
export const HEADER_LAYOUTS = ['start', 'center'] as const;
export const LOGO_SIZES = ['small', 'medium', 'large'] as const;
export const MENU_SPACES = ['tight', 'normal', 'wide'] as const;
export const MENU_SIZES = ['small', 'normal'] as const;
export const MENU_ALIGNS = ['start', 'center', 'end'] as const;

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const IsColour = () => Matches(/^#[0-9a-f]{6}$/i, { message: 'Give a colour like #0f766e' });

export class LookLinkDto {
  @ApiProperty({ type: LocalizedTextDto })
  @ValidateNested()
  @Type(() => LocalizedTextDto)
  label: LocalizedTextDto;

  @ApiProperty({ description: 'A path on the site, or an address elsewhere' })
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  href: string;
}

export class LookNoticeDto {
  @ApiProperty({ type: LocalizedTextDto })
  @ValidateNested()
  @Type(() => LocalizedTextDto)
  text: LocalizedTextDto;

  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(2000)
  href?: string | null;
}

export class LookHeaderDto {
  @ApiProperty({ enum: [...BAR_GROUNDS] })
  @IsIn(BAR_GROUNDS)
  ground: (typeof BAR_GROUNDS)[number];

  @ApiProperty({ enum: [...HEADER_LAYOUTS], description: 'Where the logo stands' })
  @IsIn(HEADER_LAYOUTS)
  layout: (typeof HEADER_LAYOUTS)[number];

  @ApiProperty({ enum: [...LOGO_SIZES] })
  @IsIn(LOGO_SIZES)
  logoSize: (typeof LOGO_SIZES)[number];

  @ApiProperty({ description: 'Stays at the top while the page scrolls' })
  @IsBoolean()
  sticky: boolean;

  @ApiProperty({ description: 'Over the page when its first section is a film' })
  @IsBoolean()
  overFilm: boolean;

  @ApiProperty({ enum: [...MENU_SPACES], description: 'The room between the menu’s links' })
  @IsIn(MENU_SPACES)
  menuSpace: (typeof MENU_SPACES)[number];

  @ApiProperty({ enum: [...MENU_SIZES], description: 'The size of the menu’s words' })
  @IsIn(MENU_SIZES)
  menuSize: (typeof MENU_SIZES)[number];

  @ApiProperty({
    enum: [...MENU_ALIGNS],
    description: 'Where the menu stands between the logo and the buttons (the logo at the start)',
  })
  @IsIn(MENU_ALIGNS)
  menuAlign: (typeof MENU_ALIGNS)[number];

  @ApiProperty({ description: 'Shows the search' }) @IsBoolean() search: boolean;
  @ApiProperty({ description: 'Shows the language switch' }) @IsBoolean() language: boolean;

  @ApiPropertyOptional({ type: LookLinkDto, nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => LookLinkDto)
  button?: LookLinkDto | null;

  @ApiPropertyOptional({ type: LookNoticeDto, nullable: true, description: 'A line above it' })
  @IsOptional()
  @ValidateNested()
  @Type(() => LookNoticeDto)
  notice?: LookNoticeDto | null;
}

/** What an item of the footer shows. */
export const FOOTER_ITEMS = [
  'about',
  'links',
  'contact',
  'social',
  'hours',
  'text',
  'button',
  'map',
  'images',
  'licences',
] as const;
export type FooterItemKind = (typeof FOOTER_ITEMS)[number];
/** How a row is split, widest parts the larger numbers: `2-1` is two thirds and one third. */
export const FOOTER_LAYOUTS = [
  '1',
  '1-1',
  '1-1-1',
  '1-1-1-1',
  '1-1-1-1-1',
  '2-1',
  '1-2',
  '2-1-1',
  '1-1-2',
] as const;
export type FooterLayout = (typeof FOOTER_LAYOUTS)[number];
export const ROW_SPACES = ['tight', 'normal', 'wide'] as const;
/** How many cells a layout has. */
export const cellsOf = (layout: FooterLayout) => layout.split('-').length;

/** Pictures an item shows, and licences it lists, at most. */
export const FOOTER_PICTURES_MAX = 12;
export const FOOTER_PICTURE_SIZES = ['small', 'medium', 'large'] as const;
export type FooterPictureSize = (typeof FOOTER_PICTURE_SIZES)[number];

const place = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? mapAddressIn(value) : value;
const trimOrNull = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || null : value;

export class FooterMapDto {
  @ApiProperty({
    description:
      'A place on Google Maps: a link shared from it, or the code it gives under «Embed a map»',
    example: 'https://maps.app.goo.gl/…',
  })
  @Transform(place)
  @IsString()
  @MaxLength(4000)
  @IsMapAddress()
  url: string;

  @ApiPropertyOptional({
    type: LocalizedTextDto,
    nullable: true,
    description: 'The address in words, under it',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => LocalizedTextDto)
  address?: LocalizedTextDto | null;

  @ApiProperty({ description: 'Shows the map itself; otherwise only a link that opens it' })
  @IsBoolean()
  show: boolean;
}

export class FooterPictureDto {
  @ApiProperty({ format: 'uuid', description: 'An image in the media library (SVG too)' })
  @IsUUID()
  mediaId: string;

  @ApiPropertyOptional({
    type: LocalizedTextDto,
    nullable: true,
    description: 'What it shows, for who cannot see it; null: the library’s own words',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => LocalizedTextDto)
  alt?: LocalizedTextDto | null;

  @ApiPropertyOptional({ type: String, nullable: true, description: 'Where it leads when pressed' })
  @IsOptional()
  @Transform(trimOrNull)
  @IsString()
  @MaxLength(2000)
  href?: string | null;
}

export class FooterLicenceDto {
  @ApiProperty({ type: LocalizedTextDto, example: { ar: 'السجل التجاري' } })
  @IsDefined()
  @ValidateNested()
  @Type(() => LocalizedTextDto)
  name: LocalizedTextDto;

  @ApiPropertyOptional({ type: String, nullable: true, example: '73104820' })
  @IsOptional()
  @Transform(trimOrNull)
  @IsString()
  @MaxLength(60)
  number?: string | null;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Its mark: an image in the media library (SVG too)',
  })
  @IsOptional()
  @IsUUID()
  mediaId?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Where a visitor checks it (the ministry’s page, the certificate)',
  })
  @IsOptional()
  @Transform(trimOrNull)
  @IsString()
  @MaxLength(2000)
  href?: string | null;
}

export class FooterItemDto {
  @ApiProperty({
    enum: [...FOOTER_ITEMS],
    description:
      'about: the logo and the line; links: the footer menu; contact: the site’s email, phones and ' +
      'address; social: the accounts and RSS; hours: the business hours; text; button; map: a place ' +
      'on Google Maps; images: pictures side by side; licences: each its mark, name and number',
  })
  @IsIn(FOOTER_ITEMS)
  kind: FooterItemKind;

  @ApiPropertyOptional({
    type: LocalizedTextDto,
    nullable: true,
    description: 'Null: its usual name',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => LocalizedTextDto)
  title?: LocalizedTextDto | null;

  @ApiPropertyOptional({
    type: LocalizedTextDto,
    nullable: true,
    description: 'A text item’s words',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => LocalizedTextDto)
  text?: LocalizedTextDto | null;

  @ApiPropertyOptional({ type: () => LookLinkDto, nullable: true, description: 'A button item’s' })
  @IsOptional()
  @ValidateNested()
  @Type(() => LookLinkDto)
  button?: LookLinkDto | null;

  @ApiPropertyOptional({ type: () => FooterMapDto, nullable: true, description: 'A map item’s' })
  @IsOptional()
  @ValidateNested()
  @Type(() => FooterMapDto)
  map?: FooterMapDto | null;

  @ApiPropertyOptional({ type: () => [FooterPictureDto], description: 'An images item’s' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(FOOTER_PICTURES_MAX)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => FooterPictureDto)
  images?: FooterPictureDto[];

  @ApiPropertyOptional({
    enum: [...FOOTER_PICTURE_SIZES],
    description: 'How tall an item’s pictures, or its licences’ marks, are; left out: medium',
  })
  @IsOptional()
  @IsIn(FOOTER_PICTURE_SIZES)
  size?: FooterPictureSize;

  @ApiPropertyOptional({ type: () => [FooterLicenceDto], description: 'A licences item’s' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(FOOTER_PICTURES_MAX)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => FooterLicenceDto)
  licences?: FooterLicenceDto[];
}

export class FooterCellDto {
  @ApiProperty({ type: [FooterItemDto], description: 'Six at most, one under the other' })
  @IsArray()
  @ArrayMaxSize(6)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => FooterItemDto)
  items: FooterItemDto[];

  @ApiProperty({ description: 'Not shown on phones' }) @IsBoolean() phoneHidden: boolean;
}

export class FooterRowDto {
  @ApiProperty({ enum: [...FOOTER_LAYOUTS], description: 'How it is split; its cells follow it' })
  @IsIn(FOOTER_LAYOUTS)
  layout: FooterLayout;

  @ApiProperty({ enum: ['inherit', ...BAR_GROUNDS], description: 'inherit: the footer’s own' })
  @IsIn(['inherit', ...BAR_GROUNDS])
  ground: 'inherit' | (typeof BAR_GROUNDS)[number];

  @ApiProperty({ enum: [...ROW_SPACES] })
  @IsIn(ROW_SPACES)
  space: (typeof ROW_SPACES)[number];

  @ApiProperty({ type: [FooterCellDto], description: 'One for each part of its layout' })
  @IsArray()
  @ArrayMaxSize(5)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => FooterCellDto)
  cells: FooterCellDto[];
}

export class LookFooterDto {
  @ApiProperty({ enum: [...BAR_GROUNDS] })
  @IsIn(BAR_GROUNDS)
  ground: (typeof BAR_GROUNDS)[number];

  @ApiProperty({ description: 'Shows the RSS link' }) @IsBoolean() rss: boolean;

  @ApiProperty({ type: [FooterRowDto], description: 'Its rows, top to bottom (four at most)' })
  @IsArray()
  @ArrayMaxSize(4)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => FooterRowDto)
  rows: FooterRowDto[];

  @ApiProperty({ description: 'The footer menu’s links beside the rights line too' })
  @IsBoolean()
  legalLinks: boolean;

  @ApiPropertyOptional({ type: LocalizedTextDto, nullable: true, description: 'A last line' })
  @IsOptional()
  @ValidateNested()
  @Type(() => LocalizedTextDto)
  note?: LocalizedTextDto | null;
}

/** What the identity is made of, beside its pictures. */
export class LookChoicesDto {
  @ApiProperty({ type: String, nullable: true, description: 'Null: the project’s own colour' })
  @IsOptional()
  @IsColour()
  brand: string | null;

  @ApiProperty({ type: String, nullable: true, description: 'For what stands out on the site' })
  @IsOptional()
  @IsColour()
  accent: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The admin’s own colour; null: the same as the site’s',
  })
  @IsOptional()
  @IsColour()
  adminBrand: string | null;

  @ApiProperty({ enum: [...SITE_FONTS], description: 'Titles' })
  @IsIn(SITE_FONTS)
  displayFont: (typeof SITE_FONTS)[number];

  @ApiProperty({ enum: [...SITE_FONTS] })
  @IsIn(SITE_FONTS)
  textFont: (typeof SITE_FONTS)[number];

  @ApiProperty({ enum: [...CORNERS] })
  @IsIn(CORNERS)
  corners: (typeof CORNERS)[number];

  @ApiProperty({ type: LookHeaderDto })
  @ValidateNested()
  @Type(() => LookHeaderDto)
  header: LookHeaderDto;

  @ApiProperty({ type: LookFooterDto })
  @ValidateNested()
  @Type(() => LookFooterDto)
  footer: LookFooterDto;
}

export class UpdateCmsLookDto extends LookChoicesDto {
  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  logoId?: string | null;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  darkLogoId?: string | null;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  iconId?: string | null;
}

/** The footer as it is kept, with what the editor shows of it: each picture, and the map found. */
export class SavedFooterMapDto extends FooterMapDto {
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The map drawn in the page; null: the link does not say where it is',
  })
  embed: string | null;
}
export class SavedFooterPictureDto extends FooterPictureDto {
  @ApiProperty({ type: MediaRefDto, nullable: true }) media: MediaRefDto | null;
}
export class SavedFooterLicenceDto extends FooterLicenceDto {
  @ApiProperty({ type: MediaRefDto, nullable: true }) media: MediaRefDto | null;
}
export class SavedFooterItemDto extends OmitType(FooterItemDto, [
  'map',
  'images',
  'size',
  'licences',
] as const) {
  @ApiProperty({ type: SavedFooterMapDto, nullable: true }) map: SavedFooterMapDto | null;
  @ApiProperty({ type: [SavedFooterPictureDto] }) images: SavedFooterPictureDto[];
  @ApiProperty({ enum: [...FOOTER_PICTURE_SIZES] }) size: FooterPictureSize;
  @ApiProperty({ type: [SavedFooterLicenceDto] }) licences: SavedFooterLicenceDto[];
}
export class SavedFooterCellDto extends OmitType(FooterCellDto, ['items'] as const) {
  @ApiProperty({ type: [SavedFooterItemDto] }) items: SavedFooterItemDto[];
}
export class SavedFooterRowDto extends OmitType(FooterRowDto, ['cells'] as const) {
  @ApiProperty({ type: [SavedFooterCellDto] }) cells: SavedFooterCellDto[];
}
export class SavedFooterDto extends OmitType(LookFooterDto, ['rows'] as const) {
  @ApiProperty({ type: [SavedFooterRowDto] }) rows: SavedFooterRowDto[];
}

export class CmsLookDto extends OmitType(LookChoicesDto, ['footer'] as const) {
  @ApiProperty({ type: SavedFooterDto }) footer: SavedFooterDto;
  @ApiProperty({ type: [LinkTargetDto], description: 'The pages of the site its buttons open' })
  links: LinkTargetDto[];
  @ApiProperty({ type: MediaRefDto, nullable: true }) logo: MediaRefDto | null;
  @ApiProperty({ type: MediaRefDto, nullable: true, description: 'For dark grounds' })
  darkLogo: MediaRefDto | null;
  @ApiProperty({ type: MediaRefDto, nullable: true, description: 'The browser tab’s' })
  icon: MediaRefDto | null;
}
