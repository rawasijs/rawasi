import type { Prisma } from '../../../../generated/prisma';
import type { Db } from '../../../../database/prisma.service';

export const CMS_SEO_REPOSITORY = Symbol('CMS_SEO_REPOSITORY');

export interface SeoRow {
  id: string;
  locale: string;
  slug: string;
  /** A page's. */
  folder: string | null;
  title: string;
  excerpt: string;
  blocks: Prisma.JsonValue;
  mediaIds: string[];
  seoTitle: string | null;
  seoDescription: string | null;
  noindex: boolean;
  coverId: string | null;
  translationOfId: string | null;
  translations: { id: string }[];
}

export interface ICmsSeoRepository {
  /** The live pages and posts, `take` of each at most. */
  live(
    q: { locale?: string; now: Date; take: number },
    db?: Db,
  ): Promise<{ pages: SeoRow[]; posts: SeoRow[] }>;
  /** Among these files, the images nobody described. */
  withoutAlt(ids: readonly string[], db?: Db): Promise<string[]>;
}
