import { ApiProperty, ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { PAGE_FRAMES, TAG_MAX_LENGTH, type PageFrame } from '../../common/cms.constants';
import { OPTION_PAGES, type OptionPageKey } from '../../common/site-pages';
import { SLUG_MAX_LENGTH } from '@rawasi/cms';
import { CONSENT_MODES, type ConsentMode } from '@rawasi/marketing';
import { PaginationQueryDto } from '@rawasi/nest-common';
import { SUPPORTED_LOCALES, type Locale } from '@rawasi/shared';
import { ApiBlocks, MediaRefDto, type BlockDto } from '../../common/content.dto';
import { PublicFormDto } from '../../forms/dto/form.dto';
import { MenuItemDto } from '../../menus/dto/menu.dto';
import { CategoryRefDto } from '../../posts/dto/post.dto';
import {
  FOOTER_ITEMS,
  FOOTER_PICTURE_SIZES,
  type FooterItemKind,
  type FooterPictureSize,
  FooterRowDto,
  LookChoicesDto,
  LookFooterDto,
  LookHeaderDto,
} from '../../look/dto/look.dto';
import { ContactOptionDto } from '../../options/dto/options.dto';
import { CmsSeoSettingsDto } from '../../seo/dto/seo.dto';
import { SocialLinksDto } from '../../settings/dto/settings.dto';
import { TrackingCodesDto } from '../../tracking/dto/tracking.dto';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class SiteLocaleQueryDto {
  @ApiPropertyOptional({ enum: [...SUPPORTED_LOCALES], default: 'ar' })
  @IsOptional()
  @IsIn(SUPPORTED_LOCALES)
  locale: Locale = 'ar';
}

export class SitePostsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: [...SUPPORTED_LOCALES], default: 'ar' })
  @IsOptional()
  @IsIn(SUPPORTED_LOCALES)
  locale: Locale = 'ar';

  @ApiPropertyOptional({ description: 'A category’s slug' })
  @IsOptional()
  @IsString()
  @MaxLength(SLUG_MAX_LENGTH)
  category?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(TAG_MAX_LENGTH)
  tag?: string;
}

export class SiteSearchQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: [...SUPPORTED_LOCALES], default: 'ar' })
  @IsOptional()
  @IsIn(SUPPORTED_LOCALES)
  locale: Locale = 'ar';

  @ApiProperty({ minLength: 2, maxLength: 100 })
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  q: string;
}

export class SiteRedirectQueryDto {
  @ApiProperty({ example: '/old-page' })
  @IsString()
  @MaxLength(2000)
  path: string;
}

export class SitePreviewQueryDto {
  @ApiProperty()
  @IsString()
  @MaxLength(2000)
  token: string;
}

/** The same entry in another language: its address there. */
export class AlternateDto {
  @ApiProperty({ enum: [...SUPPORTED_LOCALES] }) locale: string;
  @ApiProperty() slug: string;
  @ApiProperty({ description: 'Its path on the site, encoded' }) path: string;
}

export class PublicAuthorDto {
  @ApiProperty() name: string;
}

/** Without the links whose page is not open to visitors; an empty `href` only titles its list. */
export class SiteMenusDto {
  @ApiProperty({ type: [MenuItemDto] }) header: MenuItemDto[];
  @ApiProperty({ type: [MenuItemDto] }) footer: MenuItemDto[];
}

export class SiteLinkDto {
  @ApiProperty() label: string;
  @ApiProperty() href: string;
}
export class SiteNoticeDto {
  @ApiProperty() text: string;
  @ApiProperty({ type: String, nullable: true }) href: string | null;
}
export class SiteHeaderDto extends OmitType(LookHeaderDto, ['button', 'notice'] as const) {
  @ApiProperty({ type: SiteLinkDto, nullable: true }) button: SiteLinkDto | null;
  @ApiProperty({ type: SiteNoticeDto, nullable: true }) notice: SiteNoticeDto | null;
}
/** A place: its link, its address in words, and the map to draw in the page when it is shown. */
export class SiteFooterMapDto {
  @ApiProperty() url: string;
  @ApiProperty({ type: String, nullable: true }) address: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'The map, for a frame' })
  embed: string | null;
}
export class SiteFooterPictureDto {
  @ApiProperty({ type: MediaRefDto }) media: MediaRefDto;
  @ApiProperty({ description: 'What it shows' }) alt: string;
  @ApiProperty({ type: String, nullable: true }) href: string | null;
}
export class SiteFooterLicenceDto {
  @ApiProperty() name: string;
  @ApiProperty({ type: String, nullable: true }) number: string | null;
  @ApiProperty({ type: MediaRefDto, nullable: true }) media: MediaRefDto | null;
  @ApiProperty({ type: String, nullable: true }) href: string | null;
}
export class SiteFooterItemDto {
  @ApiProperty({ enum: [...FOOTER_ITEMS] }) kind: FooterItemKind;
  @ApiProperty({ type: String, nullable: true, description: 'Null: its usual name' })
  title: string | null;
  @ApiProperty({ type: String, nullable: true }) text: string | null;
  @ApiProperty({ type: SiteLinkDto, nullable: true }) button: SiteLinkDto | null;
  @ApiProperty({ type: SiteFooterMapDto, nullable: true }) map: SiteFooterMapDto | null;
  @ApiProperty({ type: [SiteFooterPictureDto] }) images: SiteFooterPictureDto[];
  @ApiProperty({ enum: [...FOOTER_PICTURE_SIZES] }) size: FooterPictureSize;
  @ApiProperty({ type: [SiteFooterLicenceDto] }) licences: SiteFooterLicenceDto[];
}
export class SiteFooterCellDto {
  @ApiProperty({ type: [SiteFooterItemDto] }) items: SiteFooterItemDto[];
  @ApiProperty() phoneHidden: boolean;
}
export class SiteFooterRowDto extends OmitType(FooterRowDto, ['cells'] as const) {
  @ApiProperty({ type: [SiteFooterCellDto] }) cells: SiteFooterCellDto[];
}
export class SiteFooterDto extends OmitType(LookFooterDto, ['note', 'rows'] as const) {
  @ApiProperty({ type: String, nullable: true }) note: string | null;
  @ApiProperty({ type: [SiteFooterRowDto] }) rows: SiteFooterRowDto[];
}

/** The identity in one language, worn by the site (and, its logos and colour, by the admin). */
export class SiteLookDto extends OmitType(LookChoicesDto, ['header', 'footer'] as const) {
  @ApiProperty({ type: SiteHeaderDto }) header: SiteHeaderDto;
  @ApiProperty({ type: SiteFooterDto }) footer: SiteFooterDto;
  @ApiProperty({ type: MediaRefDto, nullable: true }) darkLogo: MediaRefDto | null;
  @ApiProperty({ type: MediaRefDto, nullable: true }) icon: MediaRefDto | null;
}

/** One of the site's own pages: its words, or null for the site's own. */
export class SitePageDto {
  @ApiProperty({ enum: [...OPTION_PAGES] }) key: OptionPageKey;
  @ApiProperty({ description: 'Closed: its address has nothing' }) enabled: boolean;
  @ApiProperty({ type: String, nullable: true }) title: string | null;
  @ApiProperty({ type: String, nullable: true }) intro: string | null;
}
export class SiteWhatsappDto {
  @ApiProperty() enabled: boolean;
  @ApiProperty({ type: String, nullable: true }) label: string | null;
  @ApiProperty({ type: String, nullable: true }) message: string | null;
}
export class SiteClosedSignDto {
  @ApiProperty({ description: 'Visitors read this instead of the site' }) enabled: boolean;
  @ApiProperty({ type: String, nullable: true }) title: string | null;
  @ApiProperty({ type: String, nullable: true }) text: string | null;
}
/** The site's options in one language. */
export class SiteOptionsDto {
  @ApiProperty({ type: [SitePageDto] }) pages: SitePageDto[];
  @ApiProperty({ type: SiteWhatsappDto }) whatsapp: SiteWhatsappDto;
  @ApiProperty({ type: SiteClosedSignDto }) closed: SiteClosedSignDto;
  @ApiProperty({ type: ContactOptionDto }) contact: ContactOptionDto;
}

/** How visitors are asked before anything measures them, in one language. */
export class SiteConsentDto {
  @ApiProperty({ enum: [...CONSENT_MODES] }) mode: ConsentMode;
  @ApiProperty({ type: String, nullable: true, description: 'Null: the site’s own words' })
  text: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'The privacy page, while it is open' })
  link: string | null;
}
export class SiteTrackingDto {
  @ApiProperty({ type: TrackingCodesDto }) codes: TrackingCodesDto;
  @ApiProperty({ type: SiteConsentDto }) consent: SiteConsentDto;
}

/** What every page of the site shows: the site's name, logo, contact, accounts and menus. */
/** One of the offices, in the language asked. */
export class SiteOfficeDto {
  @ApiProperty() name: string;
  @ApiProperty({ type: String, nullable: true }) address: string | null;
  @ApiProperty({ description: 'Opens its place on Google Maps' }) mapUrl: string;
  @ApiProperty({ type: String, nullable: true }) phone: string | null;
}

export class SiteDto {
  @ApiProperty({ enum: [...SUPPORTED_LOCALES] }) locale: string;
  @ApiProperty() name: string;
  @ApiProperty({ type: String, nullable: true }) tagline: string | null;
  @ApiProperty({ type: String, nullable: true }) description: string | null;
  @ApiProperty({ type: String, nullable: true }) address: string | null;
  @ApiProperty({ type: MediaRefDto, nullable: true }) logo: MediaRefDto | null;
  @ApiProperty({ type: String, nullable: true }) email: string | null;
  @ApiProperty({ type: String, nullable: true }) phone: string | null;
  @ApiProperty({ type: String, nullable: true }) whatsapp: string | null;
  @ApiProperty({ type: SocialLinksDto }) social: SocialLinksDto;
  @ApiProperty({ type: [SiteOfficeDto] }) offices: SiteOfficeDto[];
  @ApiProperty({ type: SiteMenusDto }) menus: SiteMenusDto;
  @ApiProperty({ type: SiteLookDto }) look: SiteLookDto;
  @ApiProperty({ type: SiteOptionsDto }) options: SiteOptionsDto;
  @ApiProperty({ type: CmsSeoSettingsDto }) seo: CmsSeoSettingsDto;
  @ApiProperty({ type: SiteTrackingDto }) tracking: SiteTrackingDto;
  @ApiProperty({
    ...{ type: 'object', additionalProperties: { type: 'string' } },
    example: { 'blog.readMore': 'اقرأها كاملة' },
    description: 'The staff’s words in place of the site’s own, by key',
  })
  words: Record<string, string>;
}

export class PostCardDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: [...SUPPORTED_LOCALES] }) locale: string;
  @ApiProperty() slug: string;
  @ApiProperty() title: string;
  @ApiProperty({ description: 'Its summary, or its first words' }) excerpt: string;
  @ApiProperty({ type: MediaRefDto, nullable: true }) cover: MediaRefDto | null;
  @ApiProperty({ type: CategoryRefDto, nullable: true }) category: CategoryRefDto | null;
  @ApiProperty({ type: [String] }) tags: string[];
  @ApiProperty({ type: PublicAuthorDto, nullable: true }) author: PublicAuthorDto | null;
  @ApiProperty() publishedAt: Date;
  @ApiProperty() readingMinutes: number;
  @ApiProperty() featured: boolean;
}

export class PublicPageDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: [...SUPPORTED_LOCALES] }) locale: string;
  @ApiProperty() slug: string;
  @ApiProperty({
    description: 'Its path on the site, encoded: the root of its language for the home page',
  })
  path: string;
  @ApiProperty() title: string;
  @ApiProperty({ type: String, nullable: true }) summary: string | null;
  @ApiProperty({ description: 'Its summary, or its first words' }) excerpt: string;
  @ApiBlocks() blocks: BlockDto[];
  @ApiProperty({ type: [MediaRefDto], description: 'The images its blocks show' })
  media: MediaRefDto[];
  @ApiProperty({ type: [PublicFormDto], description: 'The forms its blocks name' })
  forms: PublicFormDto[];
  @ApiProperty({ type: MediaRefDto, nullable: true }) cover: MediaRefDto | null;
  @ApiProperty({ enum: [...PAGE_FRAMES], description: 'What of the site stands around it' })
  frame: PageFrame;
  @ApiProperty({ type: String, nullable: true }) seoTitle: string | null;
  @ApiProperty({ type: String, nullable: true }) seoDescription: string | null;
  @ApiProperty({ description: 'Kept out of search engines' }) noindex: boolean;
  @ApiProperty({ type: Date, nullable: true, description: 'Null in a preview of a draft' })
  publishedAt: Date | null;
  @ApiProperty() updatedAt: Date;
  @ApiProperty({ type: [AlternateDto], description: 'The same page in other languages' })
  alternates: AlternateDto[];
  @ApiProperty({
    description:
      'The page the home page shows (or its translation): its own address leads to the home',
  })
  isHome: boolean;
}

/** A page as a list names it. */
export class PageCardDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() slug: string;
  @ApiProperty({ type: String, nullable: true, description: 'The address it is under' })
  folder: string | null;
  @ApiProperty({ description: 'Its path on the site, encoded' }) path: string;
  @ApiProperty() title: string;
  @ApiProperty({ description: 'Its summary, or its first words' }) excerpt: string;
}

export class PublicPostDto extends PublicPageDto {
  @ApiProperty({ type: CategoryRefDto, nullable: true }) category: CategoryRefDto | null;
  @ApiProperty({ type: [String] }) tags: string[];
  @ApiProperty({ type: PublicAuthorDto, nullable: true }) author: PublicAuthorDto | null;
  @ApiProperty() readingMinutes: number;
  @ApiProperty({ type: [PostCardDto], description: 'Posts in its category or with its tags' })
  related: PostCardDto[];
}

export class HomeDto {
  @ApiProperty({ type: PublicPageDto, nullable: true, description: 'The home page set, if any' })
  page: PublicPageDto | null;
  @ApiProperty({ type: [PostCardDto] }) featured: PostCardDto[];
  @ApiProperty({ type: [PostCardDto] }) latest: PostCardDto[];
}

export class PublicCategoryDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() slug: string;
  @ApiProperty() name: string;
  @ApiProperty({ type: String, nullable: true }) description: string | null;
  @ApiProperty({ description: 'Its published posts' }) postsCount: number;
}

export class SearchHitDto {
  @ApiProperty({ enum: ['page', 'post'] }) kind: 'page' | 'post';
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: [...SUPPORTED_LOCALES] }) locale: string;
  @ApiProperty() slug: string;
  @ApiProperty({ description: 'Its path on the site, encoded' }) path: string;
  @ApiProperty() title: string;
  @ApiProperty() excerpt: string;
  @ApiProperty() publishedAt: Date;
}

export class SitemapEntryDto {
  @ApiProperty({ enum: ['page', 'post', 'category'] }) kind: 'page' | 'post' | 'category';
  @ApiProperty({ enum: [...SUPPORTED_LOCALES] }) locale: string;
  @ApiProperty() slug: string;
  @ApiProperty({ description: 'Its path on the site, encoded' }) path: string;
  @ApiProperty() updatedAt: Date;
  @ApiProperty({ type: [AlternateDto] }) alternates: AlternateDto[];
  @ApiProperty({
    type: [String],
    description: 'The pictures it shows (a film’s still), absolute: for image search',
  })
  images: string[];
}

export class FeedItemDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() slug: string;
  @ApiProperty() title: string;
  @ApiProperty() excerpt: string;
  @ApiProperty() publishedAt: Date;
  @ApiProperty({ type: String, nullable: true }) category: string | null;
  @ApiProperty({ description: 'The whole post as escaped HTML (`blocksToHtml`)' })
  contentHtml: string;
}

export class PreviewDto {
  @ApiProperty({ enum: ['page', 'post'] }) kind: 'page' | 'post';
  @ApiProperty({ type: PublicPageDto, nullable: true }) page: PublicPageDto | null;
  @ApiProperty({ type: PublicPostDto, nullable: true }) post: PublicPostDto | null;
}

export class RedirectTargetDto {
  @ApiProperty({ description: 'A path on the site, or an address elsewhere' }) to: string;
}
