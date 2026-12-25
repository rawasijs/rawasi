import { Inject, Injectable } from '@nestjs/common';
import { sitePathsOf, type MenuItem } from '@rawasi/cms';
import { CMS_LOCALES, MENU_KEYS } from '../common/cms.constants';
import { checkMenu } from '../common/content';
import {
  CMS_LINKS_SERVICE,
  type ICmsLinksService,
} from '../links/interfaces/links.service.interface';
import type { CmsMenuDto, CmsMenuParamsDto, UpdateCmsMenuDto } from './dto/menu.dto';
import {
  CMS_MENUS_REPOSITORY,
  type ICmsMenusRepository,
} from './interfaces/menus.repository.interface';
import type { ICmsMenusService } from './interfaces/menus.service.interface';

const hrefsOf = (items: readonly MenuItem[]): string[] =>
  items.flatMap((i) => [i.href, ...(i.children ?? []).map((c) => c.href)]);

/** The site's header and footer menus, one per language each, two levels of links. */
@Injectable()
export class CmsMenusService implements ICmsMenusService {
  constructor(
    @Inject(CMS_MENUS_REPOSITORY) private readonly menus: ICmsMenusRepository,
    @Inject(CMS_LINKS_SERVICE) private readonly links: ICmsLinksService,
  ) {}

  async list(): Promise<CmsMenuDto[]> {
    const saved = (await this.menus.all()).map((m) => ({
      ...m,
      items: (m.items as unknown as MenuItem[] | null) ?? [],
    }));
    // What every menu opens, asked for once.
    const targets = await this.links.targetsOf(saved.flatMap((m) => hrefsOf(m.items)));
    return MENU_KEYS.flatMap((key) =>
      CMS_LOCALES.map((locale) => {
        const menu = saved.find((m) => m.key === key && m.locale === locale);
        const paths = new Set(sitePathsOf(hrefsOf(menu?.items ?? [])));
        return {
          key,
          locale,
          items: menu?.items ?? [],
          links: targets.filter((t) => paths.has(t.path)),
          updatedAt: menu?.updatedAt ?? null,
        };
      }),
    );
  }

  async update(at: CmsMenuParamsDto, dto: UpdateCmsMenuDto): Promise<CmsMenuDto> {
    const items = checkMenu(dto.items);
    const menu = await this.menus.save(at.key, at.locale, items);
    const links = await this.links.targetsOf(hrefsOf(items));
    return { key: menu.key, locale: menu.locale, items, links, updatedAt: menu.updatedAt };
  }
}
