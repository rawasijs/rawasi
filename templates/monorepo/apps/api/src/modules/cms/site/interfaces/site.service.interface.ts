import type { Readable } from 'node:stream';
import type { ListQuery } from '@rawasi/nest-common';
import type { Paginated, Locale } from '@rawasi/shared';
import type { PublicFormDto } from '../../forms/dto/form.dto';
import type {
  FeedItemDto,
  HomeDto,
  PageCardDto,
  PostCardDto,
  PreviewDto,
  PublicCategoryDto,
  PublicPageDto,
  PublicPostDto,
  SearchHitDto,
  SiteDto,
  SitemapEntryDto,
  SitePostsQueryDto,
  SiteSearchQueryDto,
} from '../dto/site.dto';

export const CMS_SITE_SERVICE = Symbol('CMS_SITE_SERVICE');

/** A file the site serves from the media library. */
export interface MediaFile {
  /** Its bytes, or a large one's as they are asked for. */
  body: Uint8Array | Readable;
  mime: string;
  name: string;
  sha256: string;
  /** The whole file's bytes. */
  size: number;
  /** The bytes of it `body` holds (both in), when a part was asked for. */
  part: { start: number; end: number } | null;
}

export interface ICmsSiteService {
  details(locale: Locale): Promise<SiteDto>;
  home(locale: Locale): Promise<HomeDto>;
  page(locale: Locale, slug: string): Promise<PublicPageDto>;
  /** The pages a search engine is told of, but the home page, by their title. */
  pages(locale: Locale): Promise<PageCardDto[]>;
  /** A form the staff built, for the contact page. */
  form(id: string, locale: Locale): Promise<PublicFormDto>;
  posts(q: ListQuery<SitePostsQueryDto>): Promise<Paginated<PostCardDto>>;
  post(locale: Locale, slug: string): Promise<PublicPostDto>;
  categories(locale: Locale): Promise<PublicCategoryDto[]>;
  search(q: ListQuery<SiteSearchQueryDto>): Promise<Paginated<SearchHitDto>>;
  sitemap(): Promise<SitemapEntryDto[]>;
  feed(locale: Locale): Promise<FeedItemDto[]>;
  preview(token: string): Promise<PreviewDto>;
  file(key: string, range?: string): Promise<MediaFile | null>;
}
