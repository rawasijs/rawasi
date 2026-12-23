import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PLACES, seedPlaces } from '../../prisma/places';
import { PrismaService } from '../../src/database/prisma.service';
import { bearer, createTestApp, resetDatabase, tokenFor } from './harness';

interface Place {
  id: string;
  code: string;
  name: string;
  nameEn: string;
  region?: string;
  regionId?: string;
  isRegionSeat?: boolean;
}

/** Countries and the Kingdom's places, as `pnpm db:seed` fills them, read by the pickers. */
describe('places', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let token: string;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await resetDatabase(prisma);
    await seedPlaces(prisma);
    token = await tokenFor(app, prisma, 'viewer@example.com');
  });
  afterAll(async () => {
    await app.close();
  });

  const pick = async (route: string, query: Record<string, string | number> = {}) => {
    const res = await request(app.getHttpServer())
      .get(`/api/v1/${route}/lookup`)
      .query(query)
      .set(bearer(token))
      .expect(200);
    return res.body as { data: Place[]; meta: { total: number; limit: number } };
  };
  const names = (page: { data: Place[] }) => page.data.map((p) => p.name);

  it('fills the tables from @rawasi/seed, and a second run changes nothing', async () => {
    const counts = () =>
      Promise.all([
        prisma.country.count(),
        prisma.region.count(),
        prisma.governorate.count(),
        prisma.city.count(),
      ]);
    const { countries, regions, governorates, cities } = PLACES;
    const all = [countries, regions, governorates, cities].map((places) => places.length);
    expect(await counts()).toEqual(all);

    const riyadh = await prisma.city.findUniqueOrThrow({ where: { code: 'riyadh' } });
    const abha = await prisma.city.findUniqueOrThrow({ where: { code: 'abha' } });
    await prisma.city.update({ where: { id: riyadh.id }, data: { name: 'الرياظ' } });
    const own = await prisma.city.create({
      data: { code: 'x-dubai', regionId: riyadh.regionId, name: 'دبي', nameEn: 'Dubai' },
    });
    await seedPlaces(prisma);
    // A row that differs is corrected in place; the project's own row stays as it is.
    expect(await prisma.city.findUniqueOrThrow({ where: { code: 'riyadh' } })).toEqual(riyadh);
    expect(await prisma.city.findUniqueOrThrow({ where: { code: 'abha' } })).toEqual(abha);
    expect(await prisma.city.findUniqueOrThrow({ where: { id: own.id } })).toEqual(own);
    await prisma.city.delete({ where: { id: own.id } });
    expect(await counts()).toEqual(all);
  });

  it('asks who is asking, and no permission more', async () => {
    for (const route of ['countries', 'regions', 'governorates', 'cities'])
      await request(app.getHttpServer()).get(`/api/v1/${route}/lookup`).expect(401);
    expect((await pick('countries')).meta).toMatchObject({
      total: PLACES.countries.length,
      limit: 15,
    });
  });

  it('finds a place however its Arabic is written, by its English name or its nationality', async () => {
    expect(names(await pick('countries', { search: 'السعوديه' }))).toEqual([
      'المملكة العربية السعودية',
    ]);
    expect(names(await pick('countries', { search: 'كويتي' }))).toContain('الكويت');
    const [dutch, ...others] = (await pick('countries', { search: 'dutch' })).data;
    expect(others).toEqual([]);
    expect(dutch).toMatchObject({
      nationality: 'هولندي',
      nationalityEn: 'Dutch',
      nameEn: 'Netherlands',
    });
    expect(names(await pick('cities', { search: 'jeddah' }))).toEqual(['جدة']);
    expect(names(await pick('cities', { search: 'جده' }))).toContain('جدة');
  });

  it('narrows from the country to the region, its governorates and their cities', async () => {
    const [country] = (await pick('countries', { search: 'السعودية' })).data;
    const regions = await pick('regions', { countryId: country!.id });
    expect(regions.meta.total).toBe(13);
    const makkah = regions.data.find((r) => r.code === 'SA-02')!;

    const governorates = await pick('governorates', { regionId: makkah.id, limit: 50 });
    expect(governorates.data.every((g) => g.regionId === makkah.id)).toBe(true);
    expect(governorates.data.filter((g) => g.isRegionSeat).map((g) => g.name)).toEqual([
      'مكة المكرمة',
    ]);
    const taif = governorates.data.find((g) => g.name === 'الطائف')!;

    const cities = await pick('cities', { governorateId: taif.id, limit: 50 });
    expect(names(cities)).toContain('الطائف');
    expect(names(cities)).not.toContain('جدة');
    expect((await pick('cities', { regionId: makkah.id, limit: 100 })).meta.total).toBe(
      PLACES.cities.filter((c) => c.region === 'SA-02').length,
    );
    const nowhere = '00000000-0000-4000-8000-000000000000';
    expect((await pick('cities', { regionId: nowhere })).meta.total).toBe(0);
  });

  it('says which region a city is in, for two cities of one name', async () => {
    const same = (await pick('cities', { search: 'تربة' })).data.filter((c) => c.name === 'تربة');
    expect(same.map((c) => c.region).sort()).toEqual(['منطقة حائل', 'منطقة مكة المكرمة']);
  });

  it('puts the chosen place first on the first page only', async () => {
    const chosen = await prisma.city.findUniqueOrThrow({ where: { code: 'yanbu' } });
    const first = await pick('cities', { includeIds: chosen.id });
    expect(first.data[0]).toMatchObject({ id: chosen.id, name: chosen.name });
    expect(first.data.filter((c) => c.id === chosen.id)).toHaveLength(1);
    const second = await pick('cities', { includeIds: chosen.id, page: 2 });
    expect(second.data[0]!.id).not.toBe(chosen.id);
  });
});
