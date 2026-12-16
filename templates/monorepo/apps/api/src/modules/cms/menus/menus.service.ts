import { Inject, Injectable } from '@nestjs/common';
import type { MenuItem } from '@rawasi/cms';
import { CMS_LOCALES, MENU_KEYS } from '../common/cms.constants';
import { checkMenu } from '../common/content';
import type { CmsMenuDto, CmsMenuParamsDto, UpdateCmsMenuDto } from './dto/menu.dto';
import {
  CMS_MENUS_REPOSITORY,
  type ICmsMenusRepository,
} from './interfaces/menus.repository.interface';
import type { ICmsMenusService } from './interfaces/menus.service.interface';

/** The site's header and footer menus, one per language each, two levels of links. */
@Injectable()
export class CmsMenusService implements ICmsMenusService {
  constructor(@Inject(CMS_MENUS_REPOSITORY) private readonly menus: ICmsMenusRepository) {}

  async list(): Promise<CmsMenuDto[]> {
    const saved = await this.menus.all();
    return MENU_KEYS.flatMap((key) =>
      CMS_LOCALES.map((locale) => {
        const menu = saved.find((m) => m.key === key && m.locale === locale);
        return {
          key,
          locale,
          items: (menu?.items as unknown as MenuItem[] | undefined) ?? [],
          updatedAt: menu?.updatedAt ?? null,
        };
      }),
    );
  }

  async update(at: CmsMenuParamsDto, dto: UpdateCmsMenuDto): Promise<CmsMenuDto> {
    const items = checkMenu(dto.items);
    const menu = await this.menus.save(at.key, at.locale, items);
    return { key: menu.key, locale: menu.locale, items, updatedAt: menu.updatedAt };
  }
}
