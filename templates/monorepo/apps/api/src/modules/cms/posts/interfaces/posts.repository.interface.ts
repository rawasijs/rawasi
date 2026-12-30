import type { PublishState } from '@rawasi/cms';
import type { CmsMedia, CmsPost, Prisma } from '../../../../generated/prisma';
import type { Db } from '../../../../database/prisma.service';
import type { EntryRef } from '../../pages/interfaces/pages.repository.interface';

export const CMS_POSTS_REPOSITORY = Symbol('CMS_POSTS_REPOSITORY');

/** A post with what its editor and its list show beside it. */
export interface PostRow extends CmsPost {
  cover: CmsMedia | null;
  category: { id: string; name: string; slug: string } | null;
  author: { id: string; name: string } | null;
  updatedBy: { id: string; name: string } | null;
  translationOf: EntryRef | null;
  translations: EntryRef[];
}

export interface PostFilter {
  search?: string;
  locale?: string;
  state?: PublishState;
  categoryId?: string;
  tag?: string;
  featured?: boolean;
  now: Date;
  skip: number;
  take: number;
}

export type PostData = Omit<
  Prisma.CmsPostUncheckedCreateInput,
  'id' | 'createdAt' | 'updatedAt' | 'version'
>;

export interface ICmsPostsRepository {
  findPage(q: PostFilter, db?: Db): Promise<{ rows: PostRow[]; total: number }>;
  lookup(
    q: { search?: string; locale?: string; skip: number; take: number; ids: string[] },
    db?: Db,
  ): Promise<{ rows: EntryRef[]; total: number }>;
  findById(id: string, db?: Db): Promise<PostRow | null>;
  takenSlugs(locale: string, base: string, exceptId?: string, db?: Db): Promise<string[]>;
  translationOf(originalId: string, locale: string, exceptId?: string, db?: Db): Promise<boolean>;
  /** The category's language, or null when there is no such category. */
  categoryLocale(id: string, db?: Db): Promise<string | null>;
  create(data: PostData & { id?: string }, db?: Db): Promise<{ id: string }>;
  updateIfVersion(
    id: string,
    version: number,
    data: Partial<PostData> & { version: number },
    db?: Db,
  ): Promise<boolean>;
  setStatus(
    id: string,
    data: { status: CmsPost['status']; publishedAt: Date | null },
    db?: Db,
  ): Promise<void>;
  delete(id: string, db?: Db): Promise<void>;
}
