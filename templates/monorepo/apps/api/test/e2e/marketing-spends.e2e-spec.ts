import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '../../src/generated/prisma';
import { bearer, createTestApp, resetDatabase, tokenFor, type ErrorBody } from './harness';

const URL = '/api/v1/marketing/spends';
const BILL = {
  channel: 'snapchat',
  campaign: 'عرض السيّارات',
  startsOn: '2027-01-01',
  endsOn: '2027-01-31',
  amount: 150_000,
};

describe('Ad spends', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  let admin: string;
  let viewer: string;
  let other: string;
  const server = () => request(app.getHttpServer());
  const make = (body: object, token = admin) =>
    server()
      .post(URL)
      .set(bearer(token))
      .send({ ...BILL, ...body });

  beforeAll(async () => {
    app = await createTestApp();
    await resetDatabase(prisma);
    admin = await tokenFor(app, prisma, 'admin@example.com');
    viewer = await tokenFor(app, prisma, 'viewer@example.com');
    other = await tokenFor(app, prisma, 'other@example.com');
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('writes a bill down, changes it and deletes it', async () => {
    const made = await make({ clicks: 1200, note: 'فاتورة يناير' }).expect(201);
    const { id } = made.body as { id: string };
    expect(made.body).toMatchObject({ ...BILL, clicks: 1200, impressions: null });
    expect((await server().get(`${URL}/${id}`).set(bearer(viewer)).expect(200)).body).toEqual(
      made.body,
    );
    const changed = await server()
      .patch(`${URL}/${id}`)
      .set(bearer(admin))
      .send({ amount: 200_000, campaign: null })
      .expect(200);
    expect(changed.body).toMatchObject({ amount: 200_000, campaign: null, clicks: 1200 });
    // What a bill must say is left as it is or changed, never emptied.
    for (const field of ['channel', 'startsOn', 'endsOn', 'amount']) {
      const emptied = await server()
        .patch(`${URL}/${id}`)
        .set(bearer(admin))
        .send({ [field]: null })
        .expect(400);
      expect((emptied.body as ErrorBody).errors[0]!.field, field).toBe(field);
    }
    await server().delete(`${URL}/${id}`).set(bearer(admin)).expect(204);
    await server().get(`${URL}/${id}`).set(bearer(admin)).expect(404);
  });

  it('is read by who may see it, and changed by who may change it', async () => {
    const { id } = (await make({}).expect(201)).body as { id: string };
    await server().get(URL).expect(401);
    await server().get(URL).set(bearer(other)).expect(403);
    await server().get(URL).set(bearer(viewer)).expect(200);
    await make({}, viewer).expect(403);
    await server().patch(`${URL}/${id}`).set(bearer(viewer)).send({ amount: 1 }).expect(403);
    await server().delete(`${URL}/${id}`).set(bearer(viewer)).expect(403);
  });

  it('refuses what is not a bill', async () => {
    for (const body of [
      { channel: 'tv' },
      { channel: undefined },
      { amount: -1 },
      { amount: 1.5 },
      { startsOn: '01/01/2027' },
      { endsOn: '2027-02-30' },
      { clicks: 'many' },
      { campaign: 'x'.repeat(121) },
      { paidBy: 'me' },
    ])
      await make(body).expect(400);
    const backwards = await make({ endsOn: '2026-12-31' }).expect(400);
    expect((backwards.body as ErrorBody).errors[0]).toMatchObject({ field: 'endsOn' });

    const { id } = (await make({}).expect(201)).body as { id: string };
    const patched = await server()
      .patch(`${URL}/${id}`)
      .set(bearer(admin))
      .send({ startsOn: '2027-02-01' })
      .expect(400);
    expect((patched.body as ErrorBody).errors[0]).toMatchObject({ field: 'endsOn' });
    const none = '00000000-0000-4000-8000-0000000000ff';
    await server().patch(`${URL}/${none}`).set(bearer(admin)).send({ amount: 1 }).expect(404);
    await server().delete(`${URL}/${none}`).set(bearer(admin)).expect(404);
    await server().get(`${URL}/nope`).set(bearer(admin)).expect(400);
  });

  it('lists the latest days first, found by campaign, note and channel', async () => {
    await prisma.marketingSpend.deleteMany();
    await make({ endsOn: '2027-01-10', note: 'الأولى' }).expect(201);
    await make({ channel: 'tiktok', campaign: 'رمضان', endsOn: '2027-03-01' }).expect(201);
    const list = async (query = '') =>
      (await server().get(`${URL}${query}`).set(bearer(admin)).expect(200)).body as {
        data: { endsOn: string; channel: string }[];
        meta: { total: number };
      };
    expect((await list()).data.map((s) => s.endsOn)).toEqual(['2027-03-01', '2027-01-10']);
    expect((await list('?channel=tiktok')).meta.total).toBe(1);
    // As people type it: no shadda, and one letter for another.
    expect((await list(`?search=${encodeURIComponent('السيارات')}`)).meta.total).toBe(1);
    expect((await list(`?search=${encodeURIComponent('الاولى')}`)).meta.total).toBe(1);
    expect((await list('?limit=1&page=2')).data).toHaveLength(1);
    await server().get(`${URL}?channel=tv`).set(bearer(admin)).expect(400);
  });
});
