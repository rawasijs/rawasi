import type { Locale } from '@rawasi/shared';
import type { CmsPage, Prisma } from '../../../../generated/prisma';
import type { Db } from '../../../../database/prisma.service';
import type { Slice } from '../../common/slices';

export const CMS_LINKS_REPOSITORY = Symbol('CMS_LINKS_REPOSITORY');

/** A page or a post, as a link needs it. */
export interface LinkEntryRow {
  id: string;
  locale: string;
  slug: string;
  /** A page's. */
  folder?: string | null;
  title: string;
  status: CmsPage['status'];
  publishedAt: Date | null;
}

export interface LinkCategoryRow {
  id: string;
  locale: string;
  slug: string;
  name: string;
}

/** An address a page or a post had: the entry it leads to now. */
export interface OldAddressRow {
  kind: string;
  locale: string;
  slug: string;
  entry: LinkEntryRow;
}

/** Slugs by kind and language. */
export type Addresses = readonly {
  kind: 'page' | 'post' | 'category';
  locale: Locale;
  slug: string;
}[];

/** The parts of the settings links read. */
export interface LinkSettingsRow {
  options: Prisma.JsonValue;
  look: Prisma.JsonValue;
  tracking: Prisma.JsonValue;
  homePageId: string | null;
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
}

/** An entry that is `of` in another language. */
export interface TranslationRow extends Pick<
  LinkEntryRow,
  'slug' | 'folder' | 'status' | 'publishedAt'
> {
  kind: 'page' | 'post';
  of: string;
}

/** What holds links of its own to be counted. */
export type LinkingKind = 'page' | 'post' | 'shared';

/** An entry, or a shared section, with the pages it leads to. */
export interface LinkingRow {
  kind: LinkingKind;
  id: string;
  locale: string;
  title: string;
  links: string[];
}

export interface LinkSearch {
  search?: string;
  locale: Locale;
}

export interface ICmsLinksRepository {
  settings(db?: Db): Promise<LinkSettingsRow | null>;
  menus(db?: Db): Promise<{ key: string; locale: string; items: Prisma.JsonValue }[]>;
  /** What is at these addresses, and what was. */
  at(
    addresses: Addresses,
    db?: Db,
  ): Promise<{
    pages: LinkEntryRow[];
    posts: LinkEntryRow[];
    categories: LinkCategoryRow[];
    old: OldAddressRow[];
  }>;
  /** These entries in a language, those that have it. */
  translations(
    entries: readonly { kind: 'page' | 'post'; id: string }[],
    locale: Locale,
    db?: Db,
  ): Promise<TranslationRow[]>;
  /** The redirects from these paths. */
  redirectsFrom(paths: readonly string[], db?: Db): Promise<{ fromPath: string; toPath: string }[]>;
  /**
   * The redirects that lead to a page of the site: those whose address holds one of `parts` (more
   * than lead there: the reader tells), or all of them.
   */
  redirectsTo(
    parts?: readonly string[],
    db?: Db,
  ): Promise<{ id: string; fromPath: string; toPath: string }[]>;
  /** How many a search finds of each: an archived one is not to be linked to, nor the home page. */
  counts(q: LinkSearch, db?: Db): Promise<{ pages: number; posts: number; categories: number }>;
  pages(q: LinkSearch & Slice, db?: Db): Promise<LinkEntryRow[]>;
  posts(q: LinkSearch & Slice, db?: Db): Promise<LinkEntryRow[]>;
  categories(q: LinkSearch & Slice, db?: Db): Promise<LinkCategoryRow[]>;
  /** The page or the post of an address, with the addresses it had. */
  entry(
    kind: 'page' | 'post',
    locale: string,
    slug: string,
    db?: Db,
  ): Promise<{
    id: string;
    locale: string;
    slug: string;
    oldSlugs: string[];
    isHome: boolean;
  } | null>;
  /** Entries (or shared sections) that lead to any of these paths, `exceptId` left out. */
  linkingCount(
    kind: LinkingKind,
    paths: readonly string[],
    exceptId?: string,
    db?: Db,
  ): Promise<number>;
  linkingTo(
    q: { kind: LinkingKind; paths: readonly string[]; exceptId?: string } & Slice,
    db?: Db,
  ): Promise<{ id: string; locale: string; title: string }[]>;
  /** Every published entry that leads somewhere on the site, and every shared section one shows. */
  published(db?: Db): Promise<LinkingRow[]>;
}
