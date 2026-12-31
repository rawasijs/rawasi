import { Readable } from 'node:stream';
import type { ListQuery } from '@rawasi/nest-common';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  blocksToHtml,
  isLive,
  liveBlocks,
  mapIn,
  mapOf,
  mediaIdsOf,
  picksOf,
  type Block,
  type MenuItem,
} from '@rawasi/cms';
import { paginated, pickLocalized, type Locale } from '@rawasi/shared';
import type { StorageDriver } from '@rawasi/storage';
import { CLOCK, type Clock } from '../../../common/clock';
import { ENV, type Env } from '../../../config/env';
import { AppError, ERROR_CODES } from '../../../common/error-codes';
import { textList } from '../../../database/engine';
import type { Prisma } from '../../../generated/prisma';
import {
  FEED_POSTS,
  HOME_POSTS,
  PAGES_MAX,
  RELATED_POSTS,
  SITEMAP_MAX,
} from '../common/cms.constants';
import { blocksOf, homePath, searchKey, sitePath } from '../common/content';
import { localized } from '../common/localized';
import { SECTIONS } from '../common/sections';
import { sharedIdOf, withShared } from '../common/shared-blocks';
import type { PublicFormDto } from '../forms/dto/form.dto';
import {
  CMS_FORMS_SERVICE,
  type ICmsFormsService,
} from '../forms/interfaces/forms.service.interface';
import {
  CMS_LINKS_SERVICE,
  type ICmsLinksService,
} from '../links/interfaces/links.service.interface';
import { shownItems, type VisitorLinks } from '../links/visitor-links';
import type { LookLinkDto } from '../look/dto/look.dto';
import { footerMediaIds, lookLinks, readLook, type KeptLook } from '../look/look';
import { pageIsOpen, readOptions } from '../options/options';
import { readSeo } from '../seo/seo';
import { readTracking } from '../tracking/tracking';
import { readWords } from '../words/words';
import type { PageFrame } from '../common/cms.constants';
import { MediaUrls } from '../common/media-urls';
import { PreviewTokens } from '../common/preview-tokens';
import { CMS_STORAGE } from '../common/storage';
import type { LocalizedTextDto, SocialLinksDto } from '../settings/dto/settings.dto';
import { readOffices } from '../settings/offices';
import type {
  AlternateDto,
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
  SiteLookDto,
  SiteOptionsDto,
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
  type SiteSettingsRow,
  type SitemapRow,
  type Translated,
} from './interfaces/site.repository.interface';
import type { ICmsSiteService, MediaFile } from './interfaces/site.service.interface';

/** The staff's words in a language; null for the site's own: never Arabic ones in English. */
const ownWords = (words: LocalizedTextDto | null | undefined, locale: Locale) =>
  words?.[locale] || null;

/**
 * What the public site reads, with no sign-in: published entries whose time has come, the site's
 * details and menus, search, the sitemap and the feed, previews by link, and the library's files.
 */
@Injectable()
export class CmsSiteService implements ICmsSiteService {
  constructor(
    @Inject(CMS_SITE_REPOSITORY) private readonly site: ICmsSiteRepository,
    @Inject(CMS_LINKS_SERVICE) private readonly links: Pick<ICmsLinksService, 'visitorLinks'>,
    @Inject(CMS_FORMS_SERVICE) private readonly forms: Pick<ICmsFormsService, 'shown'>,
    @Inject(CMS_STORAGE) private readonly storage: StorageDriver,
    private readonly urls: MediaUrls,
    private readonly previews: PreviewTokens,
    @Inject(ENV) private readonly env: Env,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  async details(locale: Locale): Promise<SiteDto> {
    const [settings, menus] = await Promise.all([this.site.settings(), this.site.menus(locale)]);
    const itemsOf = (key: string) =>
      (menus.find((m) => m.key === key)?.items as unknown as MenuItem[] | undefined) ?? [];
    const [header, footer] = [itemsOf('header'), itemsOf('footer')];
    const look = readLook(settings?.look);
    const { codes, consent } = readTracking(settings?.tracking);
    // A page that is not open is not led to from every page of the site.
    const links = await this.links.visitorLinks(
      [
        ...[...header, ...footer].flatMap((i) => [i, ...(i.children ?? [])]).map((i) => i.href),
        ...lookLinks(look).map((l) => l.href),
        ...(consent.link ? [consent.link] : []),
      ],
      locale,
    );
    const text = (v: Prisma.JsonValue | null | undefined) => {
      const l = localized(v);
      return l ? pickLocalized(l, locale) : null;
    };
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
      offices: readOffices(settings?.offices).map((o) => ({
        name: pickLocalized(o.name, locale),
        address: o.address && pickLocalized(o.address, locale),
        mapUrl: mapOf(o.mapUrl)!.url,
        phone: o.phone,
      })),
      menus: { header: shownItems(header, links), footer: shownItems(footer, links) },
      look: await this.look(settings, look, links, locale),
      options: this.options(settings, locale),
      seo: readSeo(settings?.seo),
      words: readWords(settings?.words)[locale],
      tracking: {
        codes,
        consent: {
          mode: consent.mode,
          text: ownWords(consent.text, locale),
          link: consent.link ? links.translated(consent.link) : null,
        },
      },
    };
  }

  private options(settings: SiteSettingsRow | null, locale: Locale): SiteOptionsDto {
    const { pages, buttons, closed, contact } = readOptions(settings?.options);
    const own = (words: LocalizedTextDto | null) => ownWords(words, locale);
    return {
      pages: pages.map((p) => ({ ...p, title: own(p.title), intro: own(p.intro) })),
      whatsapp: {
        enabled: buttons.whatsapp.enabled,
        label: own(buttons.whatsapp.label),
        message: own(buttons.whatsapp.message),
      },
      closed: { enabled: closed.enabled, title: own(closed.title), text: own(closed.text) },
      contact,
    };
  }

  /** A blog the staff closed has nothing to show: no post, no category, nothing found in it. */
  private async blogIsOpen(): Promise<boolean> {
    return pageIsOpen(readOptions(await this.site.options()), 'blog');
  }

  private async look(
    settings: SiteSettingsRow | null,
    { header, footer, ...look }: KeptLook,
    links: VisitorLinks,
    locale: Locale,
  ): Promise<SiteLookDto> {
    const files = new Map(
      (await this.site.media(footerMediaIds(footer.rows))).map((m) => [m.id, this.urls.ref(m)]),
    );
    const words = (v: { ar: string; en?: string | null }) =>
      pickLocalized({ ar: v.ar, en: v.en ?? null }, locale);
    const leads = (href: string | null | undefined) => (href ? links.translated(href) : null);
    // Chosen once for both languages.
    const button = (b: LookLinkDto | null | undefined) => {
      const href = b && links.translated(b.href);
      return b && href ? { label: words(b.label), href } : null;
    };
    return {
      ...look,
      header: {
        ...header,
        button: button(header.button),
        notice: header.notice
          ? {
              text: words(header.notice.text),
              href: header.notice.href ? links.translated(header.notice.href) : null,
            }
          : null,
      },
      footer: {
        ...footer,
        note: footer.note ? words(footer.note) : null,
        rows: footer.rows.map((row) => ({
          ...row,
          cells: row.cells.map((cell) => ({
            phoneHidden: cell.phoneHidden,
            items: cell.items.map((it) => ({
              kind: it.kind,
              title: it.title ? words(it.title) : null,
              text: it.text ? words(it.text) : null,
              button: button(it.button),
              map: it.map && {
                url: it.map.url,
                address: it.map.address ? words(it.map.address) : null,
                embed: it.map.show && it.map.embed ? mapIn(it.map.embed, locale) : null,
              },
              images: it.images.flatMap(({ mediaId, alt, href }) => {
                const media = files.get(mediaId);
                return media
                  ? [{ media, alt: alt ? words(alt) : media.alt, href: leads(href) }]
                  : [];
              }),
              size: it.size,
              licences: it.licences.map((l) => ({
                name: words(l.name),
                number: l.number ?? null,
                media: files.get(l.mediaId ?? '') ?? null,
                href: leads(l.href),
              })),
            })),
          })),
        })),
      },
      darkLogo: this.urls.refOrNull(settings?.darkLogo),
      icon: this.urls.refOrNull(settings?.icon),
    };
  }

  async home(locale: Locale): Promise<HomeDto> {
    const now = this.now();
    const [page, blog] = await Promise.all([this.site.homePage(locale, now), this.blogIsOpen()]);
    if (!blog) return { page: page ? await this.publicPage(page) : null, featured: [], latest: [] };
    const featured = await this.site.posts({ locale, featured: true, skip: 0, take: 3, now });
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

  async pages(locale: Locale): Promise<PageCardDto[]> {
    const rows = await this.site.pages(locale, this.now(), PAGES_MAX);
    return rows.map((p) => ({ ...p, path: sitePath('page', locale, p.slug, p.folder) }));
  }

  async form(id: string, locale: Locale): Promise<PublicFormDto> {
    const [form] = await this.forms.shown([id], locale);
    if (!form) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'Not found');
    return form;
  }

  async posts(q: ListQuery<SitePostsQueryDto>) {
    if (!(await this.blogIsOpen())) return paginated<PostCardDto>([], 0, q.page, q.limit);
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
    if (!(await this.blogIsOpen())) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'Not found');
    const post = await this.site.post(locale, slug);
    if (post && isLive(post, this.now())) return this.publicPost(post);
    throw await this.notFound('post', locale, slug);
  }

  async categories(locale: Locale): Promise<PublicCategoryDto[]> {
    if (!(await this.blogIsOpen())) return [];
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
      posts: await this.blogIsOpen(),
      skip: (q.page - 1) * q.limit,
      take: q.limit,
      now: this.now(),
    });
    return paginated<SearchHitDto>(
      rows.map(({ folder, ...hit }) => ({
        ...hit,
        path: sitePath(hit.kind, hit.locale, hit.slug, folder),
      })),
      total,
      q.page,
      q.limit,
    );
  }

  /** Every live address, with its other languages (pages and posts), for the sitemap. */
  async sitemap(): Promise<SitemapEntryDto[]> {
    const [found, blog] = await Promise.all([
      this.site.sitemap(this.now(), SITEMAP_MAX),
      this.blogIsOpen(),
    ]);
    const { pages, posts, categories } = blog ? found : { ...found, posts: [], categories: [] };
    const files = await this.site.media([
      ...new Set(
        [...pages, ...posts].flatMap((r) => [...(r.coverId ? [r.coverId] : []), ...r.mediaIds]),
      ),
    ]);
    // A picture as image search sees it: an image itself, a film by its still.
    const pictures = new Map(
      files.flatMap((m) => {
        const ref = this.urls.ref(m);
        const src = ref.mime.startsWith('image/') ? ref.url : ref.poster;
        return src ? [[m.id, src] as const] : [];
      }),
    );
    const imagesOf = (r: SitemapRow) => [
      ...new Set(
        [...(r.coverId ? [r.coverId] : []), ...r.mediaIds].flatMap((id) => pictures.get(id) ?? []),
      ),
    ];
    const withAlternates = (kind: 'page' | 'post', rows: SitemapRow[]): SitemapEntryDto[] => {
      // Translations share their original's id as a group.
      const group = (r: SitemapRow) => r.translationOfId ?? r.id;
      return rows.map((r) => ({
        kind,
        locale: r.locale,
        slug: r.slug,
        path: sitePath(kind, r.locale, r.slug, r.folder),
        updatedAt: r.updatedAt,
        alternates: rows
          .filter((o) => o !== r && group(o) === group(r))
          .map((o) => ({
            locale: o.locale,
            slug: o.slug,
            path: sitePath(kind, o.locale, o.slug, o.folder),
          })),
        images: imagesOf(r),
      }));
    };
    return [
      ...withAlternates('page', pages),
      ...withAlternates('post', posts),
      ...categories.map((c) => ({
        kind: 'category' as const,
        ...c,
        path: sitePath('category', c.locale, c.slug),
        alternates: [],
        images: [],
      })),
    ];
  }

  async feed(locale: Locale): Promise<FeedItemDto[]> {
    if (!(await this.blogIsOpen())) return [];
    const rows = await this.site.feed(locale, FEED_POSTS, this.now());
    const bodies = await this.shown(rows.map((p) => blocksOf(p.blocks)));
    const posts = rows.map((p, i) => ({ ...p, blocks: bodies[i] ?? [] }));
    const media = new Map(
      (await this.site.media(posts.flatMap((p) => mediaIdsOf(p.blocks)))).map((m) => [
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
      contentHtml: blocksToHtml(p.blocks, {
        media: (id) => media.get(id),
        sections: SECTIONS,
      }),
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
  async file(key: string, range?: string): Promise<MediaFile | null> {
    const media = await this.site.mediaByKey(key);
    if (!media) return null;
    const { mime, name, sha256, size } = media;
    const part = partOf(range, size);
    const body = await this.bytesOf(media.key, part ?? { start: 0, end: size - 1 }, size);
    return body ? { body, mime, name, sha256, size, part } : null;
  }

  /**
   * A stretch of a file: read at once when it is small, else a piece at a time as the visitor takes
   * it, so many slow visitors of a film never hold it whole in memory, each a copy.
   */
  private async bytesOf(key: string, { start, end }: { start: number; end: number }, size: number) {
    const { storage } = this;
    if (!storage.getRange || (start === 0 && end === size - 1 && size <= FILE_PIECE))
      return (await storage.get(key))?.subarray(start, end + 1) ?? null;
    const piece = (from: number) =>
      storage.getRange!(key, from, Math.min(from + FILE_PIECE - 1, end));
    // The first piece before the answer starts: a file that is gone is a 404.
    const first = await piece(start);
    if (!first || end - start < FILE_PIECE) return first;
    return Readable.from(
      (async function* () {
        yield first;
        for (let from = start + FILE_PIECE; from <= end; from += FILE_PIECE) {
          const next = await piece(from);
          if (!next) throw new Error(`The file ${key} went away while it was sent`);
          yield next;
        }
      })(),
      { objectMode: false },
    );
  }

  /** 404, or CMS_MOVED when the address belonged to an entry that is live under another. */
  private async notFound(kind: 'page' | 'post', locale: Locale, slug: string) {
    const moved = await this.site.movedTo(kind, locale, slug, this.now());
    return moved
      ? AppError.of(HttpStatus.NOT_FOUND, ERROR_CODES.CMS_MOVED, 'This address moved', {
          meta: { slug: moved.slug, path: sitePath(kind, locale, moved.slug, moved.folder) },
        })
      : AppError.notFound(ERROR_CODES.NOT_FOUND, 'Not found');
  }

  /** The entry's other languages that are live (its original and that one's translations). */
  private alternates(
    kind: 'page' | 'post',
    entry: Translated & { locale: string },
    isHome: boolean,
  ): AlternateDto[] {
    const now = this.now();
    const all: AlternateRow[] = entry.translationOf
      ? [entry.translationOf, ...entry.translationOf.translations]
      : entry.translations;
    return all
      .filter((a) => a.locale !== entry.locale && isLive(a, now))
      .map((a) => ({
        locale: a.locale,
        slug: a.slug,
        path: isHome ? homePath(a.locale) : sitePath(kind, a.locale, a.slug, a.folder),
      }));
  }

  /**
   * Bodies as visitors see them now: each shared section in its place, and nothing hidden or out of
   * its dates (a draft's preview shows it as it will be).
   */
  private async shown(bodies: readonly Block[][]): Promise<Block[][]> {
    const live = bodies.map((blocks) => liveBlocks(blocks, this.now()));
    const ids = new Set(live.flat().flatMap((b) => sharedIdOf(b) ?? []));
    const kept = await this.site.sharedBlocks([...ids]);
    return live.map((blocks) => withShared(blocks, kept));
  }

  private async publicPage(
    page: PublicPageRow,
    kind: 'page' | 'post' = 'page',
  ): Promise<PublicPageDto> {
    const isHome = !!(page.homeOf?.length || page.translationOf?.homeOf?.length);
    const [blocks = []] = await this.shown([blocksOf(page.blocks)]);
    const formIds = picksOf(blocks, SECTIONS).flatMap((p) => (p.from === 'forms' ? [p.id] : []));
    const [media, forms] = await Promise.all([
      this.site.media(mediaIdsOf(blocks)),
      this.forms.shown(formIds, page.locale as Locale),
    ]);
    return {
      id: page.id,
      locale: page.locale,
      slug: page.slug,
      path: isHome ? homePath(page.locale) : sitePath(kind, page.locale, page.slug, page.folder),
      title: page.title,
      summary: page.summary,
      excerpt: page.excerpt,
      blocks,
      media: media.map((m) => this.urls.ref(m)),
      forms,
      cover: this.urls.refOrNull(page.cover),
      frame: page.frame as PageFrame,
      seoTitle: page.seoTitle,
      seoDescription: page.seoDescription,
      noindex: page.noindex,
      publishedAt: page.status === 'published' ? page.publishedAt : null,
      updatedAt: page.updatedAt,
      alternates: this.alternates(kind, page, isHome),
      isHome,
    };
  }

  private async publicPost(post: PublicPostRow): Promise<PublicPostDto> {
    const [page, related] = await Promise.all([
      this.publicPage({ ...post, folder: null, frame: 'site' }, 'post'),
      this.site.related({ ...post, tags: textList(post.tags) }, RELATED_POSTS, this.now()),
    ]);
    return {
      ...page,
      category: post.category,
      tags: textList(post.tags),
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
      tags: textList(post.tags),
      author: post.author,
      publishedAt: post.publishedAt!,
      readingMinutes: post.readingMinutes,
      featured: post.featured,
    };
  }
}

/** The most of a file held for one visitor at a time. */
export const FILE_PIECE = 1024 * 1024;

/** The one part of a file a `Range` header asks for (`bytes=0-`, `bytes=-500`), or null: all of it. */
export function partOf(range: string | undefined, size: number) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(range?.trim() ?? '');
  if (!m || (!m[1] && !m[2])) return null;
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  return start <= end ? { start, end } : null;
}
