import type { ListQuery } from '@rawasi/nest-common';
import type { CmsSeoHealthDto, CmsSeoQueryDto, CmsSeoSettingsDto } from '../dto/seo.dto';

export const CMS_SEO_SERVICE = Symbol('CMS_SEO_SERVICE');

export interface ICmsSeoService {
  settings(): Promise<CmsSeoSettingsDto>;
  update(dto: CmsSeoSettingsDto): Promise<CmsSeoSettingsDto>;
  health(q: ListQuery<CmsSeoQueryDto>): Promise<CmsSeoHealthDto>;
}
