import { COUNTRY_ROWS } from './countries.data';
import { CITY_ROWS, GOVERNORATE_ROWS, REGION_ROWS } from './saudi.data';

/** A country (or a territory) of ISO 3166-1. */
export interface Country {
  /** Its two-letter ISO 3166-1 code: `SA`. */
  code: string;
  /** Its three-letter ISO 3166-1 code: `SAU`. */
  iso3: string;
  /** «المملكة العربية السعودية» */
  name: string;
  nameEn: string;
  /**
   * What its people are called, for a nationality field: «سعودي». Null for a territory whose
   * people hold another country's nationality.
   */
  nationality: string | null;
  /** `Saudi` */
  nationalityEn: string | null;
  /** Its calling code, `+966`; countries may share one (`+1`). Null where nobody has a number. */
  dialCode: string | null;
}

/** One of Saudi Arabia's 13 regions (منطقة إدارية). */
export interface Region {
  /** Its ISO 3166-2 code: `SA-01`. */
  code: string;
  /** The country it is in: `SA`. */
  country: string;
  /** «منطقة الرياض» */
  name: string;
  nameEn: string;
  /** The city it is governed from (the code of a `City`). */
  capital: string;
}

/** A governorate (محافظة), or the city its region is governed from. */
export interface Governorate {
  /** A code of ours, never changed: `al-kharj`. */
  code: string;
  /** The region it is in: `SA-01`. */
  region: string;
  /** «الخرج» */
  name: string;
  nameEn: string;
  /**
   * The city its region is governed from (مقر الإمارة): forms list it beside the governorates, but
   * it is not one. Leave these out for the governorates alone.
   */
  isRegionSeat: boolean;
  /** Its own seat (the code of a `City`); null for «البيضاء», which has no town yet. */
  seat: string | null;
}

/** A city or a town. */
export interface City {
  /** A code of ours, never changed: `riyadh`. */
  code: string;
  /** The region it is in: `SA-01`. */
  region: string;
  /** The governorate it is in (the code of a `Governorate`). */
  governorate: string;
  /** «الرياض» */
  name: string;
  nameEn: string;
  /** About its middle. */
  lat: number;
  lng: number;
}

/** Every country and territory of ISO 3166-1, by code. Filter it for the ones an app works with. */
export const COUNTRIES: readonly Country[] = COUNTRY_ROWS.map(
  ([code, iso3, name, nameEn, nationality, nationalityEn, dialCode]) => ({
    code,
    iso3,
    name,
    nameEn,
    nationality,
    nationalityEn,
    dialCode,
  }),
);

/** The first city of each governorate: its seat. */
const seats = new Map<string, string>();
for (const [governorate, code] of CITY_ROWS)
  if (!seats.has(governorate)) seats.set(governorate, code);

/** The first governorate of each region: the city it is governed from. */
const capitals = new Map<string, string>();
for (const [region, code] of GOVERNORATE_ROWS)
  if (!capitals.has(region)) capitals.set(region, code);

/** Saudi Arabia's 13 regions, by their ISO code. */
export const SAUDI_REGIONS: readonly Region[] = REGION_ROWS.map(([code, name, nameEn]) => ({
  code,
  country: 'SA',
  name,
  nameEn,
  capital: seats.get(capitals.get(code)!)!,
}));

/** The governorates of every region, each region's seat first. */
export const SAUDI_GOVERNORATES: readonly Governorate[] = GOVERNORATE_ROWS.map(
  ([region, code, name, nameEn]) => ({
    code,
    region,
    name,
    nameEn,
    isRegionSeat: capitals.get(region) === code,
    seat: seats.get(code) ?? null,
  }),
);

const regionOf = new Map(SAUDI_GOVERNORATES.map((g) => [g.code, g.region]));

/**
 * The cities of every governorate and the towns people know in it, each governorate's seat first.
 * Not every village: an app that needs one adds it to its own table.
 */
export const SAUDI_CITIES: readonly City[] = CITY_ROWS.map(
  ([governorate, code, name, nameEn, lat, lng]) => ({
    code,
    region: regionOf.get(governorate)!,
    governorate,
    name,
    nameEn,
    lat,
    lng,
  }),
);
