import { describe, expect, it } from 'vitest';
import {
  COUNTRIES,
  SAUDI_CITIES,
  SAUDI_GOVERNORATES,
  SAUDI_REGIONS,
  type City,
  type Governorate,
} from '../places';

/** Arabic letters and single spaces: no Latin letter, no digit; «عُمان» keeps its damma. */
const ARABIC = /^(?:[ء-غف-ي]|\u064f)+(?: [ء-غف-ي]+)*$/;
const LATIN = /^[A-Za-zÅãçéíôü'()\- ]+$/;

function repeated(values: string[]): string[] {
  return values.filter((v, i) => values.indexOf(v) !== i);
}

describe('COUNTRIES', () => {
  it('is all of ISO 3166-1, once each, by code', () => {
    const codes = COUNTRIES.map((c) => c.code);
    expect(codes).toHaveLength(249);
    expect(repeated(codes)).toEqual([]);
    expect(codes).toEqual([...codes].sort());
    expect(repeated(COUNTRIES.map((c) => c.iso3))).toEqual([]);
    for (const c of COUNTRIES) {
      expect(c.code).toMatch(/^[A-Z]{2}$/);
      expect(c.iso3).toMatch(/^[A-Z]{3}$/);
    }
  });

  it('names each in Arabic and in English, once', () => {
    for (const c of COUNTRIES) {
      expect(c.name).toMatch(ARABIC);
      expect(c.nameEn).toMatch(LATIN);
      // What its people are called, in both or in neither.
      expect(c.nationalityEn === null).toBe(c.nationality === null);
      if (c.nationality !== null) expect(c.nationality).toMatch(ARABIC);
      if (c.nationalityEn !== null) expect(c.nationalityEn).toMatch(LATIN);
      if (c.dialCode !== null) expect(c.dialCode).toMatch(/^\+[1-9]\d{0,2}$/);
    }
    expect(repeated(COUNTRIES.map((c) => c.name))).toEqual([]);
    expect(repeated(COUNTRIES.map((c) => c.nameEn))).toEqual([]);
  });

  it('says what a country’s people are called and how to call them', () => {
    const find = (code: string) => COUNTRIES.find((c) => c.code === code);
    expect(find('SA')).toEqual({
      code: 'SA',
      iso3: 'SAU',
      name: 'المملكة العربية السعودية',
      nameEn: 'Saudi Arabia',
      nationality: 'سعودي',
      nationalityEn: 'Saudi',
      dialCode: '+966',
    });
    expect(find('EG')).toMatchObject({ name: 'مصر', nationality: 'مصري', dialCode: '+20' });
    expect(find('PS')).toMatchObject({ name: 'فلسطين', nationality: 'فلسطيني' });
    // Two that are easily taken for each other.
    expect(find('NE')).toMatchObject({ nationality: 'نيجري', nationalityEn: 'Nigerien' });
    expect(find('NG')).toMatchObject({ nationality: 'نيجيري', nationalityEn: 'Nigerian' });
    // A territory: its people hold another country's nationality.
    expect(find('GL')).toMatchObject({
      name: 'غرينلاند',
      nationality: null,
      nationalityEn: null,
    });
    // Nobody lives there to be called.
    expect(find('AQ')).toMatchObject({ name: 'أنتاركتيكا', nationality: null, dialCode: null });
  });
});

describe('the Kingdom', () => {
  const governorates = new Map(SAUDI_GOVERNORATES.map((g) => [g.code, g]));
  const cities = new Map(SAUDI_CITIES.map((c) => [c.code, c]));

  it('has its 13 regions, by their ISO 3166-2 code', () => {
    expect(SAUDI_REGIONS.map((r) => [r.code, r.name])).toEqual([
      ['SA-01', 'منطقة الرياض'],
      ['SA-02', 'منطقة مكة المكرمة'],
      ['SA-03', 'منطقة المدينة المنورة'],
      ['SA-04', 'المنطقة الشرقية'],
      ['SA-05', 'منطقة القصيم'],
      ['SA-06', 'منطقة حائل'],
      ['SA-07', 'منطقة تبوك'],
      ['SA-08', 'منطقة الحدود الشمالية'],
      ['SA-09', 'منطقة جازان'],
      ['SA-10', 'منطقة نجران'],
      ['SA-11', 'منطقة الباحة'],
      ['SA-12', 'منطقة الجوف'],
      ['SA-14', 'منطقة عسير'],
    ]);
    for (const r of SAUDI_REGIONS) expect(r.country).toBe('SA');
  });

  it('governs each region from a city of its own', () => {
    const seats = SAUDI_REGIONS.map((r) => cities.get(r.capital)?.name);
    expect(seats).toEqual([
      'الرياض',
      'مكة المكرمة',
      'المدينة المنورة',
      'الدمام',
      'بريدة',
      'حائل',
      'تبوك',
      'عرعر',
      'جازان',
      'نجران',
      'الباحة',
      'سكاكا',
      'أبها',
    ]);
    for (const r of SAUDI_REGIONS) {
      expect(cities.get(r.capital)?.region).toBe(r.code);
      expect(SAUDI_GOVERNORATES.filter((g) => g.region === r.code && g.isRegionSeat)).toHaveLength(
        1,
      );
    }
  });

  it('gives every governorate a region and a seat inside it', () => {
    expect(repeated(SAUDI_GOVERNORATES.map((g) => g.code))).toEqual([]);
    for (const g of SAUDI_GOVERNORATES) {
      expect(SAUDI_REGIONS.some((r) => r.code === g.region)).toBe(true);
      if (g.seat !== null) expect(cities.get(g.seat)?.governorate).toBe(g.code);
    }
    // Made in 2022, and still without a town of its own.
    expect(SAUDI_GOVERNORATES.filter((g) => g.seat === null).map((g) => g.name)).toEqual([
      'البيضاء',
    ]);
  });

  it('puts every city in the region of its governorate, on the map of the Kingdom', () => {
    expect(repeated(SAUDI_CITIES.map((c) => c.code))).toEqual([]);
    for (const c of SAUDI_CITIES) {
      expect(governorates.get(c.governorate)?.region).toBe(c.region);
      expect(c.lat).toBeGreaterThan(16);
      expect(c.lat).toBeLessThan(32.5);
      expect(c.lng).toBeGreaterThan(34.5);
      expect(c.lng).toBeLessThan(55.7);
    }
  });

  it('names them all in Arabic and in English, never two alike in one region', () => {
    const all: (Governorate | City)[] = [...SAUDI_GOVERNORATES, ...SAUDI_CITIES];
    for (const place of all) {
      expect(place.name).toMatch(ARABIC);
      expect(place.nameEn).toMatch(LATIN);
      expect(place.code).toMatch(/^[a-z]+(-[a-z]+)*$/);
    }
    expect(repeated(SAUDI_CITIES.map((c) => `${c.region} ${c.name}`))).toEqual([]);
    expect(repeated(SAUDI_GOVERNORATES.map((g) => `${g.region} ${g.name}`))).toEqual([]);
  });

  it('knows the towns people name, where they belong', () => {
    const where = (name: string) =>
      SAUDI_CITIES.filter((c) => c.name === name).map((c) => [
        governorates.get(c.governorate)?.name,
        c.region,
      ]);
    expect(where('جدة')).toEqual([['جدة', 'SA-02']]);
    expect(where('ليلى')).toEqual([['الأفلاج', 'SA-01']]);
    expect(where('الهفوف')).toEqual([['الأحساء', 'SA-04']]);
    expect(where('خميس مشيط')).toEqual([['خميس مشيط', 'SA-14']]);
    // Two towns of the same name, in two regions.
    expect(where('تربة').map(([, region]) => region)).toEqual(['SA-02', 'SA-06']);
  });
});
