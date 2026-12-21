import type { CmsLookDto, UpdateCmsLookDto } from '../dto/look.dto';

export const CMS_LOOK_SERVICE = Symbol('CMS_LOOK_SERVICE');

export interface ICmsLookService {
  get(): Promise<CmsLookDto>;
  update(dto: UpdateCmsLookDto): Promise<CmsLookDto>;
}
