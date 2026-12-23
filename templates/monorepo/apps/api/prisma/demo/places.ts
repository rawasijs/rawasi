import type { ArabicFaker } from '@rawasi/seed';
import type { PrismaClient } from '../../src/generated/prisma';
import { PLACES } from '../places';

/** Where made-up records are: the seed's places (`prisma/places.ts`), each with its row's id. */
export type DemoPlaces = Awaited<ReturnType<typeof demoPlaces>>;

/**
 * `places.city(faker)` is a city with the ids of the governorate, the region and the country it is
 * in, so a record that has more than one of them never says «جدة» in «منطقة الرياض»;
 * `faker.address(city)` is an address there. `places.country(faker)` is a country, for a
 * nationality.
 */
export async function demoPlaces(prisma: PrismaClient) {
  const [cityRows, countryRows] = await Promise.all([
    prisma.city.findMany({
      select: {
        id: true,
        code: true,
        governorateId: true,
        regionId: true,
        region: { select: { countryId: true } },
      },
    }),
    prisma.country.findMany({ select: { id: true, code: true } }),
  ]);
  const cities = PLACES.cities.flatMap((city) => {
    const row = cityRows.find((r) => r.code === city.code);
    if (!row?.governorateId) return [];
    const { id, governorateId, regionId, region } = row;
    return [{ ...city, id, governorateId, regionId, countryId: region.countryId }];
  });
  const countries = PLACES.countries.flatMap((country) => {
    const row = countryRows.find((r) => r.code === country.code);
    return row ? [{ ...country, id: row.id }] : [];
  });
  const seeded = <Place>(places: Place[]) => {
    if (places.length === 0) throw new Error('No places in the database: run pnpm db:seed first');
    return places;
  };
  return {
    city: (faker: ArabicFaker) => faker.city(seeded(cities)),
    country: (faker: ArabicFaker) => faker.country(seeded(countries)),
  };
}
