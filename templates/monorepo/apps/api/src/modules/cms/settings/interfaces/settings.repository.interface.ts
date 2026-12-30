import type { Localized } from '@rawasi/shared';
import type { CmsMedia, CmsSettings, Prisma } from '../../../../generated/prisma';
import type { Db } from '../../../../database/prisma.service';
import type { Office } from '../offices';

export const CMS_SETTINGS_REPOSITORY = Symbol('CMS_SETTINGS_REPOSITORY');

export interface SettingsRow extends CmsSettings {
  logo: CmsMedia | null;
  darkLogo: CmsMedia | null;
  icon: CmsMedia | null;
  homePage: { id: string; title: string; slug: string } | null;
}

export interface SettingsData {
  name: Localized;
  tagline: Localized | null;
  description: Localized | null;
  address: Localized | null;
  /** Left out: as it is. */
  logoId?: string | null;
  homePageId: string | null;
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
  social: Record<string, string>;
  /** Left out: as they are. */
  offices?: Office[];
}

/** The identity: its pictures, and the rest as JSON. */
export interface LookData {
  logoId: string | null;
  darkLogoId: string | null;
  iconId: string | null;
  look: Prisma.InputJsonValue;
}

export interface ICmsSettingsRepository {
  find(db?: Db): Promise<SettingsRow | null>;
  save(data: SettingsData, db?: Db): Promise<void>;
  saveLook(data: LookData, db?: Db): Promise<void>;
  saveSeo(seo: Prisma.InputJsonValue, db?: Db): Promise<void>;
  saveOptions(options: Prisma.InputJsonValue, db?: Db): Promise<void>;
  saveTracking(tracking: Prisma.InputJsonValue, db?: Db): Promise<void>;
  saveWords(words: Prisma.InputJsonValue, db?: Db): Promise<void>;
  /** The page the home page shows (an Arabic one), or none. */
  saveHome(homePageId: string | null, db?: Db): Promise<void>;
  /** The library's files with these ids. */
  media(ids: readonly string[], db?: Db): Promise<CmsMedia[]>;
  /** A media row's type, or null when there is none. */
  mediaMime(id: string, db?: Db): Promise<string | null>;
  /** A page's language, or null when there is none. */
  pageLocale(id: string, db?: Db): Promise<string | null>;
}
