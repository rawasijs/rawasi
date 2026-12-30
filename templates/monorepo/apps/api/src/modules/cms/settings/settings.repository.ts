import { Inject, Injectable } from '@nestjs/common';
import type { Localized } from '@rawasi/shared';
import { ENV, type Env } from '../../../config/env';
import { Prisma } from '../../../generated/prisma';
import { upserting } from '../../../database/engine';
import { PrismaService, type Db } from '../../../database/prisma.service';
import type {
  ICmsSettingsRepository,
  LookData,
  SettingsData,
} from './interfaces/settings.repository.interface';

/** What is saved apart from the rest of the row. */
type SettingsPart =
  | LookData
  | { seo: Prisma.InputJsonValue }
  | { options: Prisma.InputJsonValue }
  | { tracking: Prisma.InputJsonValue }
  | { words: Prisma.InputJsonValue }
  | { homePageId: string | null };

/** The one row's id. */
export const SETTINGS_ID = 'site';

/** A text in both languages as stored: no empty English (it falls back to Arabic). */
const json = (value: Localized | null) =>
  value ? { ar: value.ar, ...(value.en ? { en: value.en } : {}) } : Prisma.DbNull;

@Injectable()
export class CmsSettingsRepository implements ICmsSettingsRepository {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  find(db: Db = this.prisma) {
    return db.cmsSettings.findUnique({
      where: { id: SETTINGS_ID },
      include: {
        logo: true,
        darkLogo: true,
        icon: true,
        homePage: { select: { id: true, title: true, slug: true } },
      },
    });
  }

  async save(data: SettingsData, db: Db = this.prisma) {
    const row = {
      ...data,
      name: { ar: data.name.ar, ...(data.name.en ? { en: data.name.en } : {}) },
      tagline: json(data.tagline),
      description: json(data.description),
      address: json(data.address),
      offices: data.offices as Prisma.InputJsonValue | undefined,
    };
    await upserting(() =>
      db.cmsSettings.upsert({
        where: { id: SETTINGS_ID },
        create: { id: SETTINGS_ID, ...row },
        update: row,
      }),
    );
  }

  saveLook(data: LookData, db: Db = this.prisma) {
    return this.patch(data, db);
  }

  saveSeo(seo: Prisma.InputJsonValue, db: Db = this.prisma) {
    return this.patch({ seo }, db);
  }

  saveOptions(options: Prisma.InputJsonValue, db: Db = this.prisma) {
    return this.patch({ options }, db);
  }

  saveTracking(tracking: Prisma.InputJsonValue, db: Db = this.prisma) {
    return this.patch({ tracking }, db);
  }

  saveWords(words: Prisma.InputJsonValue, db: Db = this.prisma) {
    return this.patch({ words }, db);
  }

  saveHome(homePageId: string | null, db: Db = this.prisma) {
    return this.patch({ homePageId }, db);
  }

  /** A part of the row; before the settings are first saved, the row is made with the app's name. */
  private async patch(data: SettingsPart, db: Db): Promise<void> {
    await upserting(() =>
      db.cmsSettings.upsert({
        where: { id: SETTINGS_ID },
        create: { id: SETTINGS_ID, name: { ar: this.env.APP_NAME }, ...data },
        update: data,
      }),
    );
  }

  media(ids: readonly string[], db: Db = this.prisma) {
    if (ids.length === 0) return Promise.resolve([]);
    return db.cmsMedia.findMany({ where: { id: { in: [...ids] } } });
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
