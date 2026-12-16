import { Injectable } from '@nestjs/common';
import type { Localized } from '@rawasi/shared';
import { Prisma } from '../../../generated/prisma';
import { PrismaService, type Db } from '../../../database/prisma.service';
import type {
  ICmsSettingsRepository,
  SettingsData,
} from './interfaces/settings.repository.interface';

/** The one row's id. */
export const SETTINGS_ID = 'site';

/** A text in both languages as stored: no empty English (it falls back to Arabic). */
const json = (value: Localized | null) =>
  value ? { ar: value.ar, ...(value.en ? { en: value.en } : {}) } : Prisma.DbNull;

@Injectable()
export class CmsSettingsRepository implements ICmsSettingsRepository {
  constructor(private readonly prisma: PrismaService) {}

  find(db: Db = this.prisma) {
    return db.cmsSettings.findUnique({
      where: { id: SETTINGS_ID },
      include: { logo: true, homePage: { select: { id: true, title: true, slug: true } } },
    });
  }

  async save(data: SettingsData, db: Db = this.prisma) {
    const row = {
      ...data,
      name: { ar: data.name.ar, ...(data.name.en ? { en: data.name.en } : {}) },
      tagline: json(data.tagline),
      description: json(data.description),
      address: json(data.address),
    };
    await db.cmsSettings.upsert({
      where: { id: SETTINGS_ID },
      create: { id: SETTINGS_ID, ...row },
      update: row,
    });
  }

  async mediaMime(id: string, db: Db = this.prisma) {
    return (await db.cmsMedia.findUnique({ where: { id }, select: { mime: true } }))?.mime ?? null;
  }

  async pageLocale(id: string, db: Db = this.prisma) {
    return (
      (await db.cmsPage.findUnique({ where: { id }, select: { locale: true } }))?.locale ?? null
    );
  }
}
