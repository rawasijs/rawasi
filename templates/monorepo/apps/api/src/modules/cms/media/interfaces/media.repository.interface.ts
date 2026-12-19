import type { CmsMedia } from '../../../../generated/prisma';
import type { Db } from '../../../../database/prisma.service';

export const CMS_MEDIA_REPOSITORY = Symbol('CMS_MEDIA_REPOSITORY');

export type MediaData = Omit<CmsMedia, 'id' | 'createdAt' | 'updatedAt' | 'searchText'>;

export interface ICmsMediaRepository {
  findPage(
    q: { search?: string; kind?: 'image' | 'document'; skip: number; take: number },
    db?: Db,
  ): Promise<{ rows: CmsMedia[]; total: number }>;
  findById(id: string, db?: Db): Promise<CmsMedia | null>;
  findByKey(key: string, db?: Db): Promise<CmsMedia | null>;
  create(data: MediaData, db?: Db): Promise<CmsMedia>;
  update(id: string, data: Partial<Pick<CmsMedia, 'alt' | 'name'>>, db?: Db): Promise<CmsMedia>;
  delete(id: string, db?: Db): Promise<void>;
  /** Where a file is shown: how many pages and posts, and whether it is the site's logo. */
  usage(id: string, db?: Db): Promise<{ pages: number; posts: number; logo: boolean }>;
}
