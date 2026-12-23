import { Inject, Injectable } from '@nestjs/common';
import type { ListQuery, LookupQueryDto } from '@rawasi/nest-common';
import { paginated } from '@rawasi/shared';
import type {
  CityLookupQueryDto,
  GovernorateLookupQueryDto,
  RegionLookupQueryDto,
} from './dto/places.dto';
import {
  PLACES_REPOSITORY,
  type IPlacesRepository,
  type PlacesPick,
} from './interfaces/places.repository.interface';
import type { IPlacesService } from './interfaces/places.service.interface';

const pickOf = (q: ListQuery<LookupQueryDto>): PlacesPick => ({
  search: q.search,
  skip: (q.page - 1) * q.limit,
  take: q.limit,
  ids: q.includeIds ?? [],
});

/** Countries, and the Kingdom's regions, governorates and cities: each picker narrows the next. */
@Injectable()
export class PlacesService implements IPlacesService {
  constructor(@Inject(PLACES_REPOSITORY) private readonly places: IPlacesRepository) {}

  async countries(q: ListQuery<LookupQueryDto>) {
    const { rows, total } = await this.places.countries(pickOf(q));
    return paginated(rows, total, q.page, q.limit);
  }

  async regions(q: ListQuery<RegionLookupQueryDto>) {
    const { rows, total } = await this.places.regions({ ...pickOf(q), countryId: q.countryId });
    return paginated(rows, total, q.page, q.limit);
  }

  async governorates(q: ListQuery<GovernorateLookupQueryDto>) {
    const { rows, total } = await this.places.governorates({ ...pickOf(q), regionId: q.regionId });
    return paginated(rows, total, q.page, q.limit);
  }

  async cities(q: ListQuery<CityLookupQueryDto>) {
    const { rows, total } = await this.places.cities({
      ...pickOf(q),
      regionId: q.regionId,
      governorateId: q.governorateId,
    });
    return paginated(rows, total, q.page, q.limit);
  }
}
