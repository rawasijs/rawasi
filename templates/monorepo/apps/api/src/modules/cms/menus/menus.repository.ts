import { Injectable } from '@nestjs/common';
import type { MenuItem } from '@rawasi/cms';
import { upserting } from '../../../database/engine';
import { PrismaService, type Db } from '../../../database/prisma.service';
import { asJson } from '../common/content';
import type { ICmsMenusRepository } from './interfaces/menus.repository.interface';

@Injectable()
export class CmsMenusRepository implements ICmsMenusRepository {
  constructor(private readonly prisma: PrismaService) {}

  all(db: Db = this.prisma) {
    return db.cmsMenu.findMany({ orderBy: [{ key: 'asc' }, { locale: 'asc' }] });
  }

  find(key: string, locale: string, db: Db = this.prisma) {
    return db.cmsMenu.findUnique({ where: { key_locale: { key, locale } } });
  }

  save(key: string, locale: string, items: MenuItem[], db: Db = this.prisma) {
    return upserting(() =>
      db.cmsMenu.upsert({
        where: { key_locale: { key, locale } },
        create: { key, locale, items: asJson(items) },
        update: { items: asJson(items) },
      }),
    );
  }
}
