import { Injectable } from '@nestjs/common';
import type { Locale } from '@rawasi/shared';
import type { Prisma } from '../../../generated/prisma';
import { byName, ignoringCase, textList } from '../../../database/engine';
import { PrismaService, type Db } from '../../../database/prisma.service';
import { searchKey, useOf } from '../common/content';
import { SHARED_LIST } from '../common/shared-blocks';
import type { Slice } from '../common/slices';
import { SETTINGS_ID } from '../settings/settings.repository';
import type {
  Addresses,
  ICmsLinksRepository,
  LinkEntryRow,
  LinkingKind,
  LinkSearch,
  TranslationRow,
} from './interfaces/links.repository.interface';

const entry = {
  id: true,
  locale: true,
  slug: true,
  title: true,
  status: true,
  publishedAt: true,
} as const;
const page = { ...entry, folder: true } as const;
const category = { id: true, locale: true, slug: true, name: true } as const;

type TwinRow = Omit<TranslationRow, 'kind' | 'of'> & { locale: string };
/** An entry with its other languages. */
interface TwinsRow {
  id: string;
  translationOf: (TwinRow & { translations: TwinRow[] }) | null;
  translations: TwinRow[];
}

/** `(locale, slug)` of one kind, as a filter; undefined when there are none of it. */
function whereAt(addresses: Addresses, kind: Addresses[number]['kind']) {
  const own = addresses.filter((a) => a.kind === kind);
  const locales = [...new Set(own.map((a) => a.locale))];
  return own.length === 0
    ? undefined
    : {
        OR: locales.map((locale) => ({
          locale,
          slug: { in: own.filter((a) => a.locale === locale).map((a) => a.slug) },
        })),
      };
}

const entries = (q: LinkSearch) => ({
  locale: q.locale,
  status: { not: 'archived' as const },
  ...(q.search
    ? {
        OR: [
          { title: ignoringCase({ contains: q.search }) },
          { slug: { contains: q.search.toLowerCase() } },
          { searchText: { contains: searchKey(q.search) } },
        ],
      }
    : {}),
});

/** The home page is linked to as `/`: its own address only leads there. */
const pages = (q: LinkSearch): Prisma.CmsPageWhereInput => ({
  ...entries(q),
  homeOf: { none: {} },
  NOT: { translationOf: { is: { homeOf: { some: {} } } } },
});

const categories = (q: LinkSearch): Prisma.CmsCategoryWhereInput => ({
  locale: q.locale,
  ...(q.search
    ? {
        OR: [
          { searchText: { contains: searchKey(q.search) } },
          { slug: { contains: q.search.toLowerCase() } },
        ],
      }
    : {}),
});

/** The addresses of a body's `links`, without the pages they name beside (`pageLink`). */
const pathsOf = (links: Prisma.JsonValue) => textList(links).filter((l) => l.startsWith('/'));

const leadingTo = (paths: readonly string[], exceptId?: string) => ({
  OR: paths.map((path) => ({ links: { array_contains: [path] } })),
  ...(exceptId ? { id: { not: exceptId } } : {}),
});

@Injectable()
export class CmsLinksRepository implements ICmsLinksRepository {
  constructor(private readonly prisma: PrismaService) {}

  settings(db: Db = this.prisma) {
    return db.cmsSettings.findUnique({
      where: { id: SETTINGS_ID },
      select: {
        options: true,
        look: true,
        tracking: true,
        homePageId: true,
        email: true,
        phone: true,
        whatsapp: true,
      },
    });
  }

  menus(db: Db = this.prisma) {
    return db.cmsMenu.findMany({
      select: { key: true, locale: true, items: true },
      orderBy: [{ key: 'desc' }, { locale: 'asc' }],
    });
  }

  async at(addresses: Addresses, db: Db = this.prisma) {
    const atPages = whereAt(addresses, 'page');
    const atPosts = whereAt(addresses, 'post');
    const atCategories = whereAt(addresses, 'category');
    const [pageRows, postRows, categoryRows, old] = await Promise.all([
      atPages ? db.cmsPage.findMany({ where: atPages, select: page }) : [],
      atPosts ? db.cmsPost.findMany({ where: atPosts, select: entry }) : [],
      atCategories ? db.cmsCategory.findMany({ where: atCategories, select: category }) : [],
      atPages || atPosts
        ? db.cmsOldSlug.findMany({
            where: {
              OR: [
                ...(atPages ? [{ kind: 'page', ...atPages }] : []),
                ...(atPosts ? [{ kind: 'post', ...atPosts }] : []),
              ],
            },
            select: {
              kind: true,
              locale: true,
              slug: true,
              page: { select: page },
              post: { select: entry },
            },
          })
        : [],
    ]);
    return {
      pages: pageRows,
      posts: postRows,
      categories: categoryRows,
      old: old.flatMap(({ page: toPage, post, ...at }) => {
        const leads: LinkEntryRow | null = toPage ?? post;
        return leads ? [{ ...at, entry: leads }] : [];
      }),
    };
  }

  async translations(
    entries: readonly { kind: 'page' | 'post'; id: string }[],
    locale: Locale,
    db: Db = this.prisma,
  ) {
    const twin = { locale: true, slug: true, status: true, publishedAt: true } as const;
    const query = <T extends object>(kind: 'page' | 'post', more: T) => {
      const own = { ...twin, ...more };
      const inIt = { where: { locale }, select: own };
      return {
        where: { id: { in: entries.filter((e) => e.kind === kind).map((e) => e.id) } },
        select: {
          id: true,
          translationOf: { select: { ...own, translations: inIt } },
          translations: inIt,
        },
      };
    };
    const has = (kind: 'page' | 'post') => entries.some((e) => e.kind === kind);
    const [pageRows, postRows] = await Promise.all([
      has('page') ? db.cmsPage.findMany(query('page', { folder: true as const })) : [],
      has('post') ? db.cmsPost.findMany(query('post', {})) : [],
    ]);
    const toRows =
      (kind: 'page' | 'post') =>
      ({ id, translationOf: first, translations }: TwinsRow): TranslationRow[] =>
        // Translations point at the first one written; that one may be the language asked for.
        [...(first ? [first, ...first.translations] : translations)]
          .filter((t) => t.locale === locale)
          .slice(0, 1)
          .map(({ locale: _, ...t }) => ({ kind, of: id, ...t }));
    return [...pageRows.flatMap(toRows('page')), ...postRows.flatMap(toRows('post'))];
  }

  redirectsFrom(paths: readonly string[], db: Db = this.prisma) {
    if (paths.length === 0) return Promise.resolve([]);
    return db.cmsRedirect.findMany({
      where: { fromPath: { in: [...paths] } },
      select: { fromPath: true, toPath: true },
    });
  }

  redirectsTo(parts?: readonly string[], db: Db = this.prisma) {
    return db.cmsRedirect.findMany({
      where: {
        toPath: { startsWith: '/' },
        ...(parts ? { OR: parts.map((part) => ({ toPath: { contains: part } })) } : {}),
      },
      select: { id: true, fromPath: true, toPath: true },
      orderBy: [{ fromPath: 'asc' }, { id: 'asc' }],
    });
  }

  async counts(q: LinkSearch, db: Db = this.prisma) {
    const [pageCount, posts, kept] = await Promise.all([
      db.cmsPage.count({ where: pages(q) }),
      db.cmsPost.count({ where: entries(q) }),
      db.cmsCategory.count({ where: categories(q) }),
    ]);
    return { pages: pageCount, posts, categories: kept };
  }

  pages(q: LinkSearch & Slice, db: Db = this.prisma) {
    return db.cmsPage.findMany({
      where: pages(q),
      select: page,
      orderBy: [{ title: 'asc' }, { id: 'asc' }],
      skip: q.skip,
      take: q.take,
    });
  }

  posts(q: LinkSearch & Slice, db: Db = this.prisma) {
    return db.cmsPost.findMany({
      where: entries(q),
      select: entry,
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      skip: q.skip,
      take: q.take,
    });
  }

  categories(q: LinkSearch & Slice, db: Db = this.prisma) {
    return db.cmsCategory.findMany({
      where: categories(q),
      select: category,
      orderBy: [...byName(), { id: 'asc' }],
      skip: q.skip,
      take: q.take,
    });
  }

  async entry(kind: 'page' | 'post', locale: string, slug: string, db: Db = this.prisma) {
    // Its address now, or one it had.
    const where = {
      OR: [{ locale, slug }, { oldSlugs: { some: { kind, locale, slug } } }],
    };
    const select = {
      id: true,
      locale: true,
      slug: true,
      oldSlugs: { select: { slug: true } },
    } as const;
    const orderBy = { createdAt: 'asc' as const };
    if (kind === 'post') {
      const rows = await db.cmsPost.findMany({ where, select, orderBy });
      const row = rows.find((r) => r.slug === slug) ?? rows[0];
      return row ? { ...row, oldSlugs: row.oldSlugs.map((o) => o.slug), isHome: false } : null;
    }
    const home = { homeOf: { select: { id: true } } } as const;
    const rows = await db.cmsPage.findMany({
      where,
      select: { ...select, ...home, translationOf: { select: home } },
      orderBy,
    });
    const row = rows.find((r) => r.slug === slug) ?? rows[0];
    if (!row) return null;
    const { homeOf, translationOf, ...page } = row;
    return {
      ...page,
      oldSlugs: page.oldSlugs.map((o) => o.slug),
      isHome: homeOf.length > 0 || !!translationOf?.homeOf.length,
    };
  }

  linkingCount(
    kind: LinkingKind,
    paths: readonly string[],
    exceptId?: string,
    db: Db = this.prisma,
  ) {
    const where = leadingTo(paths, exceptId);
    if (kind === 'shared') return db.cmsSharedSection.count({ where });
    return kind === 'page' ? db.cmsPage.count({ where }) : db.cmsPost.count({ where });
  }

  async linkingTo(
    q: { kind: LinkingKind; paths: readonly string[]; exceptId?: string } & Slice,
    db: Db = this.prisma,
  ) {
    const part = {
      where: leadingTo(q.paths, q.exceptId),
      orderBy: [{ updatedAt: 'desc' as const }, { id: 'desc' as const }],
      skip: q.skip,
      take: q.take,
    };
    if (q.kind === 'shared') {
      const select = { id: true, locale: true, name: true } as const;
      const rows = await db.cmsSharedSection.findMany({ ...part, select });
      return rows.map(({ name, ...row }) => ({ ...row, title: name }));
    }
    const query = { ...part, select: { id: true, locale: true, title: true } };
    return q.kind === 'page' ? db.cmsPage.findMany(query) : db.cmsPost.findMany(query);
  }

  async published(db: Db = this.prisma) {
    const query = {
      where: { status: 'published' as const },
      select: { id: true, locale: true, title: true, links: true, uses: true },
      orderBy: [{ updatedAt: 'desc' as const }, { id: 'desc' as const }],
    };
    const [pageRows, postRows, sections] = await Promise.all([
      db.cmsPage.findMany(query),
      db.cmsPost.findMany(query),
      db.cmsSharedSection.findMany({
        select: { id: true, locale: true, name: true, links: true },
        orderBy: [...byName(), { id: 'asc' }],
      }),
    ]);
    const toRow =
      (kind: 'page' | 'post') =>
      ({ links, uses: _, ...row }: (typeof pageRows)[number]) => ({
        kind,
        ...row,
        links: pathsOf(links),
      });
    const used = new Set([...pageRows, ...postRows].flatMap((e) => textList(e.uses)));
    const shared = sections
      .filter((s) => used.has(useOf(SHARED_LIST, s.id)))
      .map(({ name, links, ...row }) => ({
        ...{ kind: 'shared' as const, title: name, links: pathsOf(links) },
        ...row,
      }));
    return [...pageRows.map(toRow('page')), ...postRows.map(toRow('post')), ...shared].filter(
      (e) => e.links.length > 0,
    );
  }
}
