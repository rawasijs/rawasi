import type { CmsMenuDto, CmsMenuParamsDto, UpdateCmsMenuDto } from '../dto/menu.dto';

export const CMS_MENUS_SERVICE = Symbol('CMS_MENUS_SERVICE');

export interface ICmsMenusService {
  list(): Promise<CmsMenuDto[]>;
  update(at: CmsMenuParamsDto, dto: UpdateCmsMenuDto): Promise<CmsMenuDto>;
}
