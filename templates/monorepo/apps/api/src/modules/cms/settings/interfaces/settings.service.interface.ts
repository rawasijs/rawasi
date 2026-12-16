import type { CmsSettingsDto, UpdateCmsSettingsDto } from '../dto/settings.dto';

export const CMS_SETTINGS_SERVICE = Symbol('CMS_SETTINGS_SERVICE');

export interface ICmsSettingsService {
  get(): Promise<CmsSettingsDto>;
  update(dto: UpdateCmsSettingsDto): Promise<CmsSettingsDto>;
}
