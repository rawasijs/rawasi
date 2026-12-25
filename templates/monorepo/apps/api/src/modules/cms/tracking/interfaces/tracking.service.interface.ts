import type { CmsTrackingDto, UpdateCmsTrackingDto } from '../dto/tracking.dto';

export const CMS_TRACKING_SERVICE = Symbol('CMS_TRACKING_SERVICE');

export interface ICmsTrackingService {
  get(): Promise<CmsTrackingDto>;
  update(dto: UpdateCmsTrackingDto): Promise<CmsTrackingDto>;
}
