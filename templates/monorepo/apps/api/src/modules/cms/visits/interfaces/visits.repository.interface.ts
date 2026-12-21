import type { Db } from '../../../../database/prisma.service';

export const CMS_VISITS_REPOSITORY = Symbol('CMS_VISITS_REPOSITORY');

export interface VisitDay {
  /** `YYYY-MM-DD`, the day in Riyadh. */
  day: string;
  visits: number;
  views: number;
}

export interface ICmsVisitsRepository {
  /** One more page seen that day, and one more visit when it was the visit's first. */
  add(day: string, isNew: boolean, db?: Db): Promise<void>;
  /** The days counted from `from` to `to`, both in; a day nobody came has no row. */
  between(from: string, to: string, db?: Db): Promise<VisitDay[]>;
}
