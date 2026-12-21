import { Inject, Injectable } from '@nestjs/common';
import { addCivilDays, businessToday } from '@rawasi/shared';
import {
  CMS_VISITS_REPOSITORY,
  type ICmsVisitsRepository,
} from './interfaces/visits.repository.interface';
import type { ICmsVisitsService } from './interfaces/visits.service.interface';

/**
 * How often the site is visited: two counters a day, and nothing about who (no cookie, no address
 * kept), so it needs nobody's consent.
 */
@Injectable()
export class CmsVisitsService implements ICmsVisitsService {
  constructor(@Inject(CMS_VISITS_REPOSITORY) private readonly repo: ICmsVisitsRepository) {}

  record(isNew: boolean, now = new Date()) {
    return this.repo.add(businessToday(now), isNew);
  }

  async summary(days: number, now = new Date()) {
    const today = businessToday(now);
    const first = addCivilDays(today, 1 - days);
    const rows = await this.repo.between(addCivilDays(first, -days), today);
    const byDay = new Map(rows.map((r) => [r.day, r]));
    const period = Array.from({ length: days }, (_, i) => {
      const day = addCivilDays(first, i);
      return byDay.get(day) ?? { day, visits: 0, views: 0 };
    });
    const total = (list: { visits: number }[]) => list.reduce((sum, r) => sum + r.visits, 0);
    return {
      days: period,
      visits: total(period),
      views: period.reduce((sum, r) => sum + r.views, 0),
      previousVisits: total(rows.filter((r) => r.day < first)),
    };
  }
}
