import type { CmsCategory } from '../../../../generated/prisma';
import type { Db } from '../../../../database/prisma.service';

export const CMS_CATEGORIES_REPOSITORY = Symbol('CMS_CATEGORIES_REPOSITORY');

export interface CategoryRow extends CmsCategory {
  postsCount: number;
}

export interface CategoryData {
  locale: string;
  slug: string;
  name: string;
  description: string | null;
}

export interface ICmsCategoriesRepository {
  findPage(
    q: { search?: string; locale?: string; skip: number; take: number },
    db?: Db,
  ): Promise<{ rows: CategoryRow[]; total: number }>;
  lookup(
    q: { search?: string; locale?: string; skip: number; take: number; ids: string[] },
    db?: Db,
  ): Promise<{ rows: { id: string; name: string; locale: string }[]; total: number }>;
  findById(id: string, db?: Db): Promise<CategoryRow | null>;
  takenSlugs(locale: string, base: string, exceptId?: string, db?: Db): Promise<string[]>;
  create(data: CategoryData, db?: Db): Promise<{ id: string }>;
  update(id: string, data: Partial<CategoryData>, db?: Db): Promise<void>;
  delete(id: string, db?: Db): Promise<void>;
}
