import type { CmsMenu } from '../../../../generated/prisma';
import type { Db } from '../../../../database/prisma.service';
import type { MenuItem } from '@rawasi/cms';

export const CMS_MENUS_REPOSITORY = Symbol('CMS_MENUS_REPOSITORY');

export interface ICmsMenusRepository {
  all(db?: Db): Promise<CmsMenu[]>;
  find(key: string, locale: string, db?: Db): Promise<CmsMenu | null>;
  save(key: string, locale: string, items: MenuItem[], db?: Db): Promise<CmsMenu>;
}
