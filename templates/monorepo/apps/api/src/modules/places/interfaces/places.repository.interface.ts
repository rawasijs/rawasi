import type { Db } from '../../../database/prisma.service';
import type {
  CityLookupDto,
  CountryLookupDto,
  GovernorateLookupDto,
  RegionLookupDto,
} from '../dto/places.dto';

export const PLACES_REPOSITORY = Symbol('PLACES_REPOSITORY');

/** A page of a picker: what was typed, and the rows already chosen (first on page 1). */
export interface PlacesPick {
  search?: string;
  skip: number;
  take: number;
  ids: string[];
}
type Picked<Row> = Promise<{ rows: Row[]; total: number }>;

export interface IPlacesRepository {
  countries(q: PlacesPick, db?: Db): Picked<CountryLookupDto>;
  regions(q: PlacesPick & { countryId?: string }, db?: Db): Picked<RegionLookupDto>;
  governorates(q: PlacesPick & { regionId?: string }, db?: Db): Picked<GovernorateLookupDto>;
  cities(
    q: PlacesPick & { regionId?: string; governorateId?: string },
    db?: Db,
  ): Picked<CityLookupDto>;
}
