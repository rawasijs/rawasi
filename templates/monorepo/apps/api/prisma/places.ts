import { COUNTRIES, SAUDI_CITIES, SAUDI_GOVERNORATES, SAUDI_REGIONS } from '@rawasi/seed';
import type { PrismaClient } from '../src/generated/prisma';

/**
 * What the tables hold: the world's countries, and the Kingdom's regions, governorates and cities,
 * as @rawasi/seed has them. Filter a list for fewer of them (before the first `pnpm db:seed`: it
 * takes no row out), or add rows to it with a `code` of the project's own.
 */
export const PLACES = {
  countries: COUNTRIES,
  regions: SAUDI_REGIONS,
  governorates: SAUDI_GOVERNORATES,
  cities: SAUDI_CITIES,
};

/**
 * Puts `PLACES` in the tables. Rows are found again by `code`: one that is not there is added, one
 * that differs is corrected, so a newer version of the package brings its corrections on the next
 * run. A row with any other code (one the app added) is never touched.
 */
export async function seedPlaces(prisma: PrismaClient): Promise<void> {
  const country = await sync(
    PLACES.countries.map(({ code, name, nameEn, nationality, nationalityEn, dialCode }) => ({
      code,
      name,
      nameEn,
      nationality,
      nationalityEn,
      dialCode,
    })),
    {
      rows: () => prisma.country.findMany(),
      add: (data) => prisma.country.createMany({ data, skipDuplicates: true }),
      correct: (code, data) => prisma.country.update({ where: { code }, data }),
    },
  );
  const region = await sync(
    PLACES.regions.map((r) => ({
      code: r.code,
      countryId: country(r.country),
      name: r.name,
      nameEn: r.nameEn,
    })),
    {
      rows: () => prisma.region.findMany(),
      add: (data) => prisma.region.createMany({ data, skipDuplicates: true }),
      correct: (code, data) => prisma.region.update({ where: { code }, data }),
    },
  );
  const governorate = await sync(
    PLACES.governorates.map((g) => ({
      code: g.code,
      regionId: region(g.region),
      name: g.name,
      nameEn: g.nameEn,
      isRegionSeat: g.isRegionSeat,
    })),
    {
      rows: () => prisma.governorate.findMany(),
      add: (data) => prisma.governorate.createMany({ data, skipDuplicates: true }),
      correct: (code, data) => prisma.governorate.update({ where: { code }, data }),
    },
  );
  await sync(
    PLACES.cities.map((c) => ({
      code: c.code,
      regionId: region(c.region),
      governorateId: governorate(c.governorate),
      name: c.name,
      nameEn: c.nameEn,
      lat: c.lat,
      lng: c.lng,
    })),
    {
      rows: () => prisma.city.findMany(),
      add: (data) => prisma.city.createMany({ data, skipDuplicates: true }),
      correct: (code, data) => prisma.city.update({ where: { code }, data }),
    },
  );
}

/** Makes the table hold `data`, by `code`; answers with what gives a code's id. */
async function sync<Data extends { code: string }>(
  data: Data[],
  table: {
    rows: () => Promise<({ id: string } & { [Key in keyof Data]: Data[Key] | null })[]>;
    add: (missing: Data[]) => Promise<unknown>;
    correct: (code: string, data: Data) => Promise<unknown>;
  },
): Promise<(code: string) => string> {
  const before = new Map((await table.rows()).map((row) => [row.code as string, row]));
  const missing = data.filter((d) => !before.has(d.code));
  if (missing.length > 0) await table.add(missing);
  for (const d of data) {
    const row = before.get(d.code);
    if (row && (Object.keys(d) as (keyof Data)[]).some((key) => row[key] !== d[key]))
      await table.correct(d.code, d);
  }
  const ids = new Map((await table.rows()).map((row) => [row.code as string, row.id]));
  return (code) => {
    const id = ids.get(code);
    if (id === undefined) throw new Error(`Seed: no place has the code ${code}`);
    return id;
  };
}
