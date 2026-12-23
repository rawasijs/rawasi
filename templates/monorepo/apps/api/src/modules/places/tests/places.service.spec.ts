import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IPlacesRepository } from '../interfaces/places.repository.interface';
import { PlacesService } from '../places.service';

const riyadh = { id: 'r1', code: 'SA-01', name: 'منطقة الرياض', nameEn: 'Riyadh Region' };

describe('PlacesService', () => {
  let repo: { [K in keyof IPlacesRepository]: ReturnType<typeof vi.fn> };
  let service: PlacesService;

  beforeEach(() => {
    const found = () => vi.fn().mockResolvedValue({ rows: [riyadh], total: 16 });
    repo = { countries: found(), regions: found(), governorates: found(), cities: found() };
    service = new PlacesService(repo as unknown as IPlacesRepository);
  });

  it('pages every picker, with what was typed and the rows already chosen', async () => {
    await expect(
      service.countries({ page: 2, limit: 15, search: 'سعود', includeIds: ['c1'] }),
    ).resolves.toEqual({
      data: [riyadh],
      meta: { total: 16, page: 2, limit: 15, totalPages: 2 },
    });
    expect(repo.countries).toHaveBeenCalledWith({
      search: 'سعود',
      skip: 15,
      take: 15,
      ids: ['c1'],
    });
  });

  it('narrows a picker by the one chosen before it', async () => {
    const page = { search: undefined, skip: 0, take: 15, ids: [] };
    await service.regions({ page: 1, limit: 15, countryId: 'c1' });
    expect(repo.regions).toHaveBeenCalledWith({ ...page, countryId: 'c1' });
    await service.governorates({ page: 1, limit: 15, regionId: 'r1' });
    expect(repo.governorates).toHaveBeenCalledWith({ ...page, regionId: 'r1' });
    await service.cities({ page: 1, limit: 15, regionId: 'r1', governorateId: 'g1' });
    expect(repo.cities).toHaveBeenCalledWith({ ...page, regionId: 'r1', governorateId: 'g1' });
  });
});
