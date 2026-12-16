import type { ListQuery } from '@rawasi/nest-common';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { blocksToHtml, isLive, mediaIdsOf, type MenuItem } from '@rawasi/cms';
import { paginated, pickLocalized, type Locale, type Localized } from '@rawasi/shared';
import type { StorageDriver } from '@rawasi/storage';
import { CLOCK, type Clock } from '../../../common/clock';
import { ENV, type Env } from '../../../config/env';
import { AppError, ERROR_CODES } from '../../../common/error-codes';
import type { Prisma } from '../../../generated/prisma';
import { FEED_POSTS, HOME_POSTS, RELATED_POSTS, SITEMAP_MAX } from '../common/cms.constants';
import { blocksOf, searchKey } from '../common/content';
import { MediaUrls } from '../common/media-urls';
import { PreviewTokens } from '../common/preview-tokens';
import { CMS_STORAGE } from '../common/storage';
import type { SocialLinksDto } from '../settings/dto/settings.dto';
import type {
  AlternateDto,
  FeedItemDto,
  HomeDto,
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
} from './dto/site.dto';
import {
  CMS_SITE_REPOSITORY,
  type AlternateRow,
  type CardRow,
  type ICmsSiteRepository,
  type PublicPageRow,
  type PublicPostRow,
  type SitemapRow,
  type Translated,
} from './interfaces/site.repository.interface';
import type { ICmsSiteService, MediaFile } from './interfaces/site.service.interface';

const localized = (value: Prisma.JsonValue | null | undefined): Localized | null =>
  value && typeof value === 'object' && !Array.isArray(value) && typeof value.ar === 'string'
    ? { ar: value.ar, en: typeof value.en === 'string' ? value.en : null }
    : null;

/**
 * What the public site reads, with no sign-in: published entries whose time has come, the site's
 * details and menus, search, the sitemap and the feed, previews by link, and the library's files.
 */
@Injectable()
export class CmsSiteService implements ICmsSiteService {
  constructor(
    @Inject(CMS_SITE_REPOSITORY) private readonly site: ICmsSiteRepository,
    @Inject(CMS_STORAGE) private readonly storage: StorageDriver,
    private readonly urls: MediaUrls,
    private readonly previews: PreviewTokens,
    @Inject(ENV) private readonly env: Env,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  async details(locale: Locale): Promise<SiteDto> {
    const [settings, menus] = await Promise.all([this.site.settings(), this.site.menus(locale)]);
    const text = (v: Prisma.JsonValue | null | undefined) => {
      const l = localized(v);
      return l ? pickLocalized(l, locale) : null;
    };
    const menu = (key: string) =>
      (menus.find((m) => m.key === key)?.items as unknown as MenuItem[] | undefined) ?? [];
    return {
      locale,
      // Before the site's settings are first saved, the app's own name.
      name: text(settings?.name) ?? this.env.APP_NAME,
      tagline: text(settings?.tagline),
      description: text(settings?.description),
      address: text(settings?.address),
      logo: this.urls.refOrNull(settings?.logo),
      email: settings?.email ?? null,
      phone: settings?.phone ?? null,
      whatsapp: settings?.whatsapp ?? null,
      social: (settings?.social ?? {}) as SocialLinksDto,
      menus: { header: menu('header'), footer: menu('footer') },
    };
  }

  async home(locale: Locale): Promise<HomeDto> {
    const now = this.now();
    const [page, featured] = await Promise.all([
      this.site.homePage(locale, now),
      this.site.posts({ locale, featured: true, skip: 0, take: 3, now }),
    ]);
    const latest = await this.site.posts({
      locale,
      notIds: featured.rows.map((p) => p.id),
      skip: 0,
      take: HOME_POSTS,
      now,
    });
    return {
      page: page ? await this.publicPage(page) : null,
      featured: featured.rows.map((p) => this.card(p)),
      latest: latest.rows.map((p) => this.card(p)),
    };
  }

  async page(locale: Locale, slug: string): Promise<PublicPageDto> {
    const page = await this.site.page(locale, slug);
    if (page && isLive(page, this.now())) return this.publicPage(page);
    throw await this.notFound('page', locale, slug);
  }

  async posts(q: ListQuery<SitePostsQueryDto>) {
    const { rows, total } = await this.site.posts({
      locale: q.locale,
      categorySlug: q.category,
      tag: q.tag,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
      now: this.now(),
    });
    return paginated<PostCardDto>(
      rows.map((p) => this.card(p)),
      total,
      q.page,
      q.limit,
    );
  }

  async post(locale: Locale, slug: string): Promise<PublicPostDto> {
    const post = await this.site.post(locale, slug);
    if (post && isLive(post, this.now())) return this.publicPost(post);
    throw await this.notFound('post', locale, slug);
  }

  async categories(locale: Locale): Promise<PublicCategoryDto[]> {
    const rows = await this.site.categories(locale, this.now());
    return rows.map((c) => ({
      id: c.id,
      slug: c.slug,
      name: c.name,
      description: c.description,
      postsCount: c.postsCount,
    }));
  }

  async search(q: ListQuery<SiteSearchQueryDto>) {
    const key = searchKey(q.q);
    if (!key) return paginated<SearchHitDto>([], 0, q.page, q.limit);
    const { rows, total } = await this.site.search({
      locale: q.locale,
      key,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
      now: this.now(),
    });
    return paginated<SearchHitDto>(rows, total, q.page, q.limit);
  }

  /** Every live address, with its other languages (pages and posts), for the sitemap. */
  async sitemap(): Promise<SitemapEntryDto[]> {
    const { pages, posts, categories } = await this.site.sitemap(this.now(), SITEMAP_MAX);
    const withAlternates = (kind: 'page' | 'post', rows: SitemapRow[]): SitemapEntryDto[] => {
      // Translations share their original's id as a group.
      const group = (r: SitemapRow) => r.translationOfId ?? r.id;
      return rows.map((r) => ({
        kind,
        locale: r.locale,
        slug: r.slug,
        updatedAt: r.updatedAt,
        alternates: rows
          .filter((o) => o !== r && group(o) === group(r))
          .map((o) => ({ locale: o.locale, slug: o.slug })),
      }));
    };
    return [
      ...withAlternates('page', pages),
      ...withAlternates('post', posts),
      ...categories.map((c) => ({ kind: 'category' as const, ...c, alternates: [] })),
    ];
  }

  async feed(locale: Locale): Promise<FeedItemDto[]> {
    const posts = await this.site.feed(locale, FEED_POSTS, this.now());
    const media = new Map(
      (await this.site.media(posts.flatMap((p) => mediaIdsOf(blocksOf(p.blocks))))).map((m) => [
        m.id,
        this.urls.ref(m),
      ]),
    );
    return posts.map((p) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      excerpt: p.excerpt,
      publishedAt: p.publishedAt!,
      category: p.category?.name ?? null,
      contentHtml: blocksToHtml(blocksOf(p.blocks), { media: (id) => media.get(id) }),
    }));
  }

  /** What a preview link shows: the entry as it is now, drafts too. */
  async preview(token: string): Promise<PreviewDto> {
    const target = await this.previews.verify(token);
    if (target?.kind === 'page') {
      const page = await this.site.pageById(target.id);
      if (page) return { kind: 'page', page: await this.publicPage(page), post: null };
    }
    if (target?.kind === 'post') {
      const post = await this.site.postById(target.id);
      if (post) return { kind: 'post', page: null, post: await this.publicPost(post) };
    }
    throw AppError.of(
      HttpStatus.NOT_FOUND,
      ERROR_CODES.CMS_PREVIEW_INVALID,
      'This preview link is wrong or expired',
    );
  }

  /** A library file to serve, or null (unknown key, or the file is gone). */
  async file(key: string): Promise<MediaFile | null> {
    const media = await this.site.mediaByKey(key);
    if (!media) return null;
    const body = await this.storage.get(media.key);
    return body ? { body, mime: media.mime, name: media.name, sha256: media.sha256 } : null;
  }

  /** 404, or CMS_MOVED when the address belonged to an entry that is live under another. */
  private async notFound(kind: 'page' | 'post', locale: Locale, slug: string) {
    const moved = await this.site.movedTo(kind, locale, slug, this.now());
    return moved
      ? AppError.of(HttpStatus.NOT_FOUND, ERROR_CODES.CMS_MOVED, 'This address moved', {
          meta: { slug: moved },
        })
      : AppError.notFound(ERROR_CODES.NOT_FOUND, 'Not found');
  }

  /** The entry's other languages that are live (its original and that one's translations). */
  private alternates(entry: Translated & { locale: string }): AlternateDto[] {
    const now = this.now();
    const all: AlternateRow[] = entry.translationOf
      ? [entry.translationOf, ...entry.translationOf.translations]
      : entry.translations;
    return all
      .filter((a) => a.locale !== entry.locale && isLive(a, now))
      .map((a) => ({ locale: a.locale, slug: a.slug }));
  }

  private async publicPage(page: PublicPageRow): Promise<PublicPageDto> {
    const blocks = blocksOf(page.blocks);
    const media = await this.site.media(mediaIdsOf(blocks));
    return {
      id: page.id,
      locale: page.locale,
      slug: page.slug,
      title: page.title,
      summary: page.summary,
      excerpt: page.excerpt,
      blocks,
      media: media.map((m) => this.urls.ref(m)),
      cover: this.urls.refOrNull(page.cover),
      seoTitle: page.seoTitle,
      seoDescription: page.seoDescription,
      publishedAt: page.status === 'published' ? page.publishedAt : null,
      updatedAt: page.updatedAt,
      alternates: this.alternates(page),
      isHome: !!(page.homeOf?.length || page.translationOf?.homeOf?.length),
    };
  }

  private async publicPost(post: PublicPostRow): Promise<PublicPostDto> {
    const [page, related] = await Promise.all([
      this.publicPage({ ...post, cover: post.cover }),
      this.site.related(post, RELATED_POSTS, this.now()),
    ]);
    return {
      ...page,
      category: post.category,
      tags: post.tags,
      author: post.author,
      readingMinutes: post.readingMinutes,
      related: related.map((p) => this.card(p)),
    };
  }

  private card(post: CardRow): PostCardDto {
    return {
      id: post.id,
      locale: post.locale,
      slug: post.slug,
      title: post.title,
      excerpt: post.excerpt,
      cover: this.urls.refOrNull(post.cover),
      category: post.category,
      tags: post.tags,
      author: post.author,
      publishedAt: post.publishedAt!,
      readingMinutes: post.readingMinutes,
      featured: post.featured,
    };
  }
}
