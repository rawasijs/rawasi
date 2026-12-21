import type { CmsVisitsDto } from '../dto/visits.dto';

export const CMS_VISITS_SERVICE = Symbol('CMS_VISITS_SERVICE');

export interface ICmsVisitsService {
  record(isNew: boolean, now?: Date): Promise<void>;
  /** The last `days` days, today among them, beside the same number before them. */
  summary(days: number, now?: Date): Promise<CmsVisitsDto>;
}
