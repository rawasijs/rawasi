import type { CmsRedirect } from '../../../../generated/prisma';
import type { Db } from '../../../../database/prisma.service';

export const CMS_REDIRECTS_REPOSITORY = Symbol('CMS_REDIRECTS_REPOSITORY');

export interface ICmsRedirectsRepository {
  findPage(
    q: { search?: string; skip: number; take: number },
    db?: Db,
  ): Promise<{ rows: CmsRedirect[]; total: number }>;
  findById(id: string, db?: Db): Promise<CmsRedirect | null>;
  findByPath(fromPath: string, db?: Db): Promise<CmsRedirect | null>;
  create(data: { fromPath: string; toPath: string }, db?: Db): Promise<CmsRedirect>;
  update(id: string, data: { fromPath?: string; toPath?: string }, db?: Db): Promise<CmsRedirect>;
  delete(id: string, db?: Db): Promise<void>;
}
