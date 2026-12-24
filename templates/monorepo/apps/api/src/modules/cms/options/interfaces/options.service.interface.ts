import type { CmsOptionsDto } from '../dto/options.dto';

export const CMS_OPTIONS_SERVICE = Symbol('CMS_OPTIONS_SERVICE');

export interface ICmsOptionsService {
  get(): Promise<CmsOptionsDto>;
  update(dto: CmsOptionsDto): Promise<CmsOptionsDto>;
}
