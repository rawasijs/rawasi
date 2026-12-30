import { Injectable } from '@nestjs/common';
import type { SectionBlock } from '@rawasi/cms';
import { Prisma } from '../../../generated/prisma';
import { byName, textList } from '../../../database/engine';
import { PrismaService, type Db } from '../../../database/prisma.service';
import { SETTINGS_ID } from '../settings/settings.repository';
import type { ICmsSiteRepository, SearchRow } from './interfaces/site.repository.interface';

/** What the public sees: published, and its time has come. */
const live = (now: Date) => ({ status: 'published' as const, publishedAt: { lte: now } });

/**
 * The pages a search engine is told of. The home page (and its translation) is the site's root, not
 * an address of its own.
 */
const listed = (now: Date) => ({
  ...live(now),
  noindex: false,
  homeOf: { none: {} },
  NOT: { translationOf: { is: { homeOf: { some: {} } } } },
});

const alternate = { locale: true, slug: true, status: true, publishedAt: true } as const;
const translated = {
  translationOf: { select: { ...alternate, translations: { select: alternate } } },
  translations: { select: alternate },
} as const;
const card = {
  cover: true,
  category: { select: { id: true, name: true, slug: true } },
  author: { select: { name: true } },
} as const;
const home = { homeOf: { select: { id: true } } } as const;
const pageAlternate = { ...alternate, folder: true } as const;
const pageInclude = {
  cover: true,
  ...home,
  translationOf: {
    select: { ...pageAlternate, ...home, translations: { select: pageAlternate } },
  },
  translations: { select: pageAlternate },
} as const;
const postInclude = { ...card, ...translated } as const;

/** `%`, `_` and `\` matched as themselves in a LIKE pattern. */
const likeEscaped = (text: string) => text.replace(/[\\%_]/g, (c) => `\\${c}`);

@Injectable()
export class CmsSiteRepository implements ICmsSiteRepository {
  constructor(private readonly prisma: PrismaService) {}

  settings(db: Db = this.prisma) {
    return db.cmsSettings.findUnique({
      where: { id: SETTINGS_ID },
      include: { logo: true, darkLogo: true, icon: true },
    });
  }

  async options(db: Db = this.prisma) {
    const row = await db.cmsSettings.findUnique({
      where: { id: SETTINGS_ID },
      select: { options: true },
    });
    return row?.options ?? null;
  }

  menus(locale: string, db: Db = this.prisma) {
    return db.cmsMenu.findMany({ where: { locale } });
  }

  async homePage(locale: string, now: Date, db: Db = this.prisma) {
    const settings = await db.cmsSettings.findUnique({
      where: { id: SETTINGS_ID },
      select: { homePageId: true },
    });
    const id = settings?.homePageId;
    if (!id) return null;
    return db.cmsPage.findFirst({
      where: { ...live(now), locale, OR: [{ id }, { translationOfId: id }] },
      include: pageInclude,
    });
  }

  page(locale: string, slug: string, db: Db = this.prisma) {
    return db.cmsPage.findUnique({
      where: { locale_slug: { locale, slug } },
      include: pageInclude,
    });
  }

  pageById(id: string, db: Db = this.prisma) {
    return db.cmsPage.findUnique({ where: { id }, include: pageInclude });
  }

  post(locale: string, slug: string, db: Db = this.prisma) {
    return db.cmsPost.findUnique({
      where: { locale_slug: { locale, slug } },
      include: postInclude,
    });
  }

  postById(id: string, db: Db = this.prisma) {
    return db.cmsPost.findUnique({ where: { id }, include: postInclude });
  }

  async movedTo(
    kind: 'page' | 'post',
    locale: string,
    slug: string,
    now: Date,
    db: Db = this.prisma,
  ) {
    const old = await db.cmsOldSlug.findUnique({
      where: { kind_locale_slug: { kind, locale, slug } },
      select: {
        page: { select: { slug: true, folder: true, status: true, publishedAt: true } },
        post: { select: { slug: true, status: true, publishedAt: true } },
      },
    });
    const entry = kind === 'page' ? old?.page : old?.post && { ...old.post, folder: null };
    return entry && entry.status === 'published' && entry.publishedAt && entry.publishedAt <= now
      ? { slug: entry.slug, folder: entry.folder }
      : null;
  }

  async posts(
    q: {
      locale: string;
      categorySlug?: string;
      tag?: string;
      featured?: boolean;
      notIds?: string[];
      skip: number;
      take: number;
      now: Date;
    },
    db: Db = this.prisma,
  ) {
    const where: Prisma.CmsPostWhereInput = {
      ...live(q.now),
      locale: q.locale,
      ...(q.categorySlug ? { category: { slug: q.categorySlug, locale: q.locale } } : {}),
      ...(q.tag ? { tags: { array_contains: [q.tag.trim().toLowerCase()] } } : {}),
      ...(q.featured !== undefined ? { featured: q.featured } : {}),
      ...(q.notIds?.length ? { id: { notIn: q.notIds } } : {}),
    };
    const [rows, total] = await Promise.all([
      db.cmsPost.findMany({
        where,
        include: card,
        orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
        skip: q.skip,
        take: q.take,
      }),
      db.cmsPost.count({ where }),
    ]);
    return { rows, total };
  }

  related(
    post: { id: string; locale: string; categoryId: string | null; tags: string[] },
    take: number,
    now: Date,
    db: Db = this.prisma,
  ) {
    const near: Prisma.CmsPostWhereInput[] = [
      ...(post.categoryId ? [{ categoryId: post.categoryId }] : []),
      ...post.tags.map((tag) => ({ tags: { array_contains: [tag] } })),
    ];
    return db.cmsPost.findMany({
      where: {
        ...live(now),
        locale: post.locale,
        id: { not: post.id },
        ...(near.length ? { OR: near } : {}),
      },
      include: card,
      orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
      take,
    });
  }

  async categories(locale: string, now: Date, db: Db = this.prisma) {
    const rows = await db.cmsCategory.findMany({
      where: { locale },
      include: { _count: { select: { posts: { where: live(now) } } } },
      orderBy: [...byName(), { id: 'asc' }],
    });
    return rows.map(({ _count, ...c }) => ({ ...c, postsCount: _count.posts }));
  }

  async search(
    q: { locale: string; key: string; posts: boolean; skip: number; take: number; now: Date },
    db: Db = this.prisma,
  ) {
    const pattern = `%${likeEscaped(q.key)}%`;
    const pages = Prisma.sql`
      SELECT 'page' AS kind, id, locale, slug, folder, title, excerpt, published_at
        FROM cms_pages
       WHERE locale = ${q.locale} AND status = 'published' AND published_at <= ${q.now}
         AND search_text LIKE ${pattern}`;
    const hits = q.posts
      ? Prisma.sql`${pages}
      UNION ALL
      SELECT 'post' AS kind, id, locale, slug, NULL AS folder, title, excerpt, published_at
        FROM cms_posts
       WHERE locale = ${q.locale} AND status = 'published' AND published_at <= ${q.now}
         AND search_text LIKE ${pattern}`
      : pages;
    const [rows, count] = await Promise.all([
      db.$queryRaw<(Omit<SearchRow, 'publishedAt'> & { published_at: Date })[]>`
        SELECT * FROM (${hits}) AS hits
         ORDER BY (kind = 'page') DESC, published_at DESC, id DESC
         LIMIT ${q.take} OFFSET ${q.skip}`,
      db.$queryRaw<{ total: bigint }[]>`SELECT count(*) AS total FROM (${hits}) AS hits`,
    ]);
    return {
      rows: rows.map(({ published_at: publishedAt, ...hit }) => ({ ...hit, publishedAt })),
      total: Number(count[0]?.total ?? 0),
    };
  }

  pages(locale: string, now: Date, take: number, db: Db = this.prisma) {
    return db.cmsPage.findMany({
      where: { ...listed(now), locale },
      select: { id: true, slug: true, folder: true, title: true, excerpt: true },
      orderBy: [{ title: 'asc' }, { id: 'asc' }],
      take,
    });
  }

  async sitemap(now: Date, take: number, db: Db = this.prisma) {
    const select = {
      id: true,
      locale: true,
      slug: true,
      updatedAt: true,
      translationOfId: true,
      coverId: true,
      mediaIds: true,
    } as const;
    const order = [{ updatedAt: 'desc' as const }, { id: 'asc' as const }];
    const [pages, posts, categories] = await Promise.all([
      db.cmsPage.findMany({
        where: listed(now),
        select: { ...select, folder: true },
        orderBy: order,
        take,
      }),
      db.cmsPost.findMany({
        where: { ...live(now), noindex: false },
        select,
        orderBy: order,
        take,
      }),
      db.cmsCategory.findMany({
        where: { posts: { some: live(now) } },
        select: { locale: true, slug: true, updatedAt: true },
        orderBy: [{ slug: 'asc' }],
        take,
      }),
    ]);
    const toRow = <T extends { mediaIds: Prisma.JsonValue }>(e: T) => ({
      ...e,
      mediaIds: textList(e.mediaIds),
    });
    return {
      pages: pages.map((p) => toRow(p)),
      posts: posts.map((p) => toRow(p)),
      categories,
    };
  }

  feed(locale: string, take: number, now: Date, db: Db = this.prisma) {
    return db.cmsPost.findMany({
      where: { ...live(now), locale },
      include: { category: { select: { name: true } } },
      orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
      take,
    });
  }

  async sharedBlocks(ids: readonly string[], db: Db = this.prisma) {
    const rows =
      ids.length > 0
        ? await db.cmsSharedSection.findMany({
            where: { id: { in: [...ids] } },
            select: { id: true, block: true },
          })
        : [];
    return new Map(rows.map((r) => [r.id, r.block as unknown as SectionBlock]));
  }

  media(ids: readonly string[], db: Db = this.prisma) {
    if (ids.length === 0) return Promise.resolve([]);
    return db.cmsMedia.findMany({
      where: { id: { in: [...ids] } },
      include: { poster: { select: { key: true } } },
    });
  }

  mediaByKey(key: string, db: Db = this.prisma) {
    return db.cmsMedia.findUnique({ where: { key } });
  }
}
