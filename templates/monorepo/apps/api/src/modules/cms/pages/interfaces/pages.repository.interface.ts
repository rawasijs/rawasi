import type { PublishState } from '@rawasi/cms';
import type { CmsMedia, CmsPage, Prisma } from '../../../../generated/prisma';
import type { Db } from '../../../../database/prisma.service';

export const CMS_PAGES_REPOSITORY = Symbol('CMS_PAGES_REPOSITORY');

export interface EntryRef {
  id: string;
  locale: string;
  slug: string;
  title: string;
  status: CmsPage['status'];
}

/** The settings naming a page the home page. */
type HomeOf = { homeOf: { id: string }[] };

/** A page with what its editor shows beside it. */
export interface PageRow extends CmsPage, HomeOf {
  cover: CmsMedia | null;
  updatedBy: { id: string; name: string } | null;
  translationOf: (EntryRef & HomeOf) | null;
  translations: EntryRef[];
}

export interface PageFilter {
  search?: string;
  locale?: string;
  state?: PublishState;
  // rawasi:feature marketing
  /** The campaigns' pages alone, or the site's own alone. */
  campaign?: boolean;
  // rawasi:end marketing
  now: Date;
  skip: number;
  take: number;
}

export type PageData = Omit<
  Prisma.CmsPageUncheckedCreateInput,
  'id' | 'createdAt' | 'updatedAt' | 'version'
>;

export interface ICmsPagesRepository {
  findPage(q: PageFilter, db?: Db): Promise<{ rows: PageRow[]; total: number }>;
  lookup(
    q: { search?: string; locale?: string; skip: number; take: number; ids: string[] },
    db?: Db,
  ): Promise<{ rows: (EntryRef & { folder: string | null })[]; total: number }>;
  findById(id: string, db?: Db): Promise<PageRow | null>;
  /** Slugs in a language equal to `base` or `base-…`, the entry `exceptId` left out. */
  takenSlugs(locale: string, base: string, exceptId?: string, db?: Db): Promise<string[]>;
  /** Another entry translating `originalId` into `locale`. */
  translationOf(originalId: string, locale: string, exceptId?: string, db?: Db): Promise<boolean>;
  create(data: PageData, db?: Db): Promise<{ id: string }>;
  /** Saves only when the stored version is `version`: false when someone saved in between. */
  updateIfVersion(
    id: string,
    version: number,
    data: Partial<PageData> & { version: number },
    db?: Db,
  ): Promise<boolean>;
  setStatus(
    id: string,
    data: { status: CmsPage['status']; publishedAt: Date | null },
    db?: Db,
  ): Promise<void>;
  delete(id: string, db?: Db): Promise<void>;
}
