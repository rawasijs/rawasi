import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Mocked } from '../../common/tests/fixtures';
import type { ICmsVisitsRepository } from '../interfaces/visits.repository.interface';
import { CmsVisitsService } from '../visits.service';

describe('CmsVisitsService', () => {
  let repo: Mocked<ICmsVisitsRepository>;
  let service: CmsVisitsService;

  beforeEach(() => {
    repo = { add: vi.fn(), between: vi.fn().mockResolvedValue([]) };
    service = new CmsVisitsService(repo as unknown as ICmsVisitsRepository);
  });

  it('counts a visit on the day it is in Riyadh', async () => {
    // 22:30 UTC is 01:30 the next day there.
    await service.record(true, new Date('2026-12-19T22:30:00Z'));
    expect(repo.add).toHaveBeenCalledWith('2026-12-20', true);
  });

  it('gives every day of the period, quiet ones too, and what came before it', async () => {
    repo.between.mockResolvedValue([
      { day: '2026-12-08', visits: 4, views: 9 },
      { day: '2026-12-14', visits: 2, views: 3 },
      { day: '2026-12-20', visits: 5, views: 11 },
    ]);
    const got = await service.summary(7, new Date('2026-12-20T09:00:00Z'));
    expect(repo.between).toHaveBeenCalledWith('2026-12-07', '2026-12-20');
    expect(got.days.map((d) => d.day)).toEqual(
      [14, 15, 16, 17, 18, 19, 20].map((d) => `2026-12-${d}`),
    );
    expect(got.days[1]).toEqual({ day: '2026-12-15', visits: 0, views: 0 });
    expect(got).toMatchObject({ visits: 7, views: 14, previousVisits: 4 });
  });
});
