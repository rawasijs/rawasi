import { Inject, Injectable } from '@nestjs/common';
import { hasTags } from '@rawasi/marketing';
import { CLOCK, type Clock } from '../../../common/clock';
import {
  CMS_LINKS_SERVICE,
  type ICmsLinksService,
} from '../links/interfaces/links.service.interface';
import {
  CMS_MENUS_REPOSITORY,
  type ICmsMenusRepository,
} from '../menus/interfaces/menus.repository.interface';
import {
  CMS_SETTINGS_REPOSITORY,
  type ICmsSettingsRepository,
} from '../settings/interfaces/settings.repository.interface';
import { readTracking } from '../tracking/tracking';
import { CHECKLIST, type ChecklistKey, type CmsChecklistDto } from './checklist.dto';
import { CMS_CHECKLIST_REPOSITORY, type ICmsChecklistRepository } from './checklist.repository';

export const CMS_CHECKLIST_SERVICE = Symbol('CMS_CHECKLIST_SERVICE');

export interface ICmsChecklistService {
  get(): Promise<CmsChecklistDto>;
}

const missing = (there: boolean) => (there ? 0 : 1);

/** What is still to do for the site to look finished: counted from what is there, never blocking. */
@Injectable()
export class CmsChecklistService implements ICmsChecklistService {
  constructor(
    @Inject(CMS_SETTINGS_REPOSITORY) private readonly settings: ICmsSettingsRepository,
    @Inject(CMS_MENUS_REPOSITORY) private readonly menus: ICmsMenusRepository,
    @Inject(CMS_LINKS_SERVICE) private readonly links: ICmsLinksService,
    @Inject(CMS_CHECKLIST_REPOSITORY) private readonly checklist: ICmsChecklistRepository,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  async get(): Promise<CmsChecklistDto> {
    const [row, menu, broken, english, home] = await Promise.all([
      this.settings.find(),
      this.menus.find('header', 'ar'),
      this.links.broken({ page: 1, limit: 1 }),
      this.checklist.pagesWithoutEnglish(),
      this.checklist.homeIsLive(this.now()),
    ]);
    const left: Record<ChecklistKey, number> = {
      logo: missing(!!row?.logoId),
      home: missing(home),
      menu: missing(Array.isArray(menu?.items) && menu.items.length > 0),
      contact: missing(!!row?.email && !!row.phone),
      whatsapp: missing(!!row?.whatsapp),
      social: missing(Object.values((row?.social ?? {}) as Record<string, unknown>).some(Boolean)),
      links: broken.meta.total,
      english,
      analytics: missing(hasTags(readTracking(row?.tracking).codes)),
    };
    return { items: CHECKLIST.map((key) => ({ key, left: left[key] })) };
  }
}
