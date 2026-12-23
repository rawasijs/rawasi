import type { ListQuery, LookupQueryDto } from '@rawasi/nest-common';
import type { Paginated } from '@rawasi/shared';
import type {
  CityLookupDto,
  CityLookupQueryDto,
  CountryLookupDto,
  GovernorateLookupDto,
  GovernorateLookupQueryDto,
  RegionLookupDto,
  RegionLookupQueryDto,
} from '../dto/places.dto';

export const PLACES_SERVICE = Symbol('PLACES_SERVICE');

/** Countries, and the Kingdom's regions, governorates and cities, for the pickers. */
export interface IPlacesService {
  countries(q: ListQuery<LookupQueryDto>): Promise<Paginated<CountryLookupDto>>;
  regions(q: ListQuery<RegionLookupQueryDto>): Promise<Paginated<RegionLookupDto>>;
  governorates(q: ListQuery<GovernorateLookupQueryDto>): Promise<Paginated<GovernorateLookupDto>>;
  cities(q: ListQuery<CityLookupQueryDto>): Promise<Paginated<CityLookupDto>>;
}
