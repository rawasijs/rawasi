import type { SectionBlock } from '@rawasi/cms';
import type {
  CmsCategory,
  CmsMedia,
  CmsMenu,
  CmsPage,
  CmsPost,
  CmsSettings,
  Prisma,
} from '../../../../generated/prisma';
import type { Db } from '../../../../database/prisma.service';

export const CMS_SITE_REPOSITORY = Symbol('CMS_SITE_REPOSITORY');

/** Enough of another language's entry to link to it while it is live. */
export interface AlternateRow {
  locale: string;
  slug: string;
  /** A page's. */
  folder?: string | null;
  status: CmsPage['status'];
  publishedAt: Date | null;
}

/** The settings naming a page the home page. */
type HomeOf = { homeOf?: { id: string }[] };

/** An entry with its translations (or the one it translates, and that one's other translations). */
export interface Translated {
  translationOf: (AlternateRow & HomeOf & { translations: AlternateRow[] }) | null;
  translations: AlternateRow[];
}

export interface PublicPageRow extends CmsPage, Translated, HomeOf {
  cover: CmsMedia | null;
}

export interface CardRow extends CmsPost {
  cover: CmsMedia | null;
  category: { id: string; name: string; slug: string } | null;
  author: { name: string } | null;
}

export interface PublicPostRow extends CardRow, Translated {}

export interface SearchRow {
  kind: 'page' | 'post';
  id: string;
  locale: string;
  slug: string;
  folder: string | null;
  title: string;
  excerpt: string;
  publishedAt: Date;
}

export interface SitemapRow {
  id: string;
  locale: string;
  slug: string;
  /** A page's. */
  folder?: string | null;
  updatedAt: Date;
  translationOfId: string | null;
  /** What it shows: its cover, then its body's files. */
  coverId: string | null;
  mediaIds: string[];
}

export interface SiteSettingsRow extends CmsSettings {
  logo: CmsMedia | null;
  darkLogo: CmsMedia | null;
  icon: CmsMedia | null;
}

export interface ICmsSiteRepository {
  settings(db?: Db): Promise<SiteSettingsRow | null>;
  /** The options alone, as stored. */
  options(db?: Db): Promise<Prisma.JsonValue | null>;
  menus(locale: string, db?: Db): Promise<CmsMenu[]>;
  /** The home page set (an Arabic page), or its translation in `locale`, while live. */
  homePage(locale: string, now: Date, db?: Db): Promise<PublicPageRow | null>;
  page(locale: string, slug: string, db?: Db): Promise<PublicPageRow | null>;
  pageById(id: string, db?: Db): Promise<PublicPageRow | null>;
  post(locale: string, slug: string, db?: Db): Promise<PublicPostRow | null>;
  postById(id: string, db?: Db): Promise<PublicPostRow | null>;
  /** Where an old address of a page or post leads: the entry's current one, if live. */
  movedTo(
    kind: 'page' | 'post',
    locale: string,
    slug: string,
    now: Date,
    db?: Db,
  ): Promise<{ slug: string; folder: string | null } | null>;
  /** Live posts, newest first. */
  posts(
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
    db?: Db,
  ): Promise<{ rows: CardRow[]; total: number }>;
  /** Live posts sharing the post's category or a tag, newest first. */
  related(
    post: { id: string; locale: string; categoryId: string | null; tags: string[] },
    take: number,
    now: Date,
    db?: Db,
  ): Promise<CardRow[]>;
  categories(locale: string, now: Date, db?: Db): Promise<(CmsCategory & { postsCount: number })[]>;
  /** Live pages, then (`posts`) live posts, whose search text holds `key`. */
  search(
    q: { locale: string; key: string; posts: boolean; skip: number; take: number; now: Date },
    db?: Db,
  ): Promise<{ rows: SearchRow[]; total: number }>;
  /** The live pages visitors find by a search engine, but the home page, by their title. */
  pages(
    locale: string,
    now: Date,
    take: number,
    db?: Db,
  ): Promise<Pick<CmsPage, 'id' | 'slug' | 'folder' | 'title' | 'excerpt'>[]>;
  sitemap(
    now: Date,
    take: number,
    db?: Db,
  ): Promise<{
    pages: SitemapRow[];
    posts: SitemapRow[];
    categories: { locale: string; slug: string; updatedAt: Date }[];
  }>;
  /** The newest live posts, with their bodies. */
  feed(
    locale: string,
    take: number,
    now: Date,
    db?: Db,
  ): Promise<(CmsPost & { category: { name: string } | null })[]>;
  /** The shared sections among these ids, by id. */
  sharedBlocks(ids: readonly string[], db?: Db): Promise<Map<string, SectionBlock>>;
  media(ids: readonly string[], db?: Db): Promise<CmsMedia[]>;
  mediaByKey(key: string, db?: Db): Promise<CmsMedia | null>;
}
