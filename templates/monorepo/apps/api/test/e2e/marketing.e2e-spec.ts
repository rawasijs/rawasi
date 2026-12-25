import type { INestApplication } from '@nestjs/common';
import type { ConversionHttp } from '@rawasi/marketing/server';
import { JOB_QUEUE, type InlineJobQueue } from '@rawasi/nest-jobs';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CLOCK } from '../../src/common/clock';
import { PrismaClient } from '../../src/generated/prisma';
import { CONVERSION_HTTP } from '../../src/modules/marketing/connections/interfaces/connections.service.interface';
import { PRUNE_AD_SIGNALS } from '../../src/modules/marketing/connections/jobs/conversion.jobs';
import {
  MARKETING,
  type IMarketing,
} from '../../src/modules/marketing/conversions/interfaces/marketing.interface';
import { bearer, createTestApp, resetDatabase, tokenFor, type ErrorBody } from './harness';

const URL = '/api/v1/marketing';
const TODAY = '2026-12-25';
/** What the platforms are told, kept here: nothing leaves the test. */
const calls: { url: string; body: string; headers: Record<string, string> }[] = [];
const answer = { status: 200, body: '{}' };
const http: ConversionHttp = (call) => {
  calls.push(call);
  return Promise.resolve({ ...answer });
};

type Page = { id: string; slug: string; campaign: string | null; numbers: { visits: number } };

describe('Marketing', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  let now = new Date(`${TODAY}T09:00:00Z`);
  let admin: string;
  let viewer: string;
  let other: string;
  /** Each a visitor of their own, so the contact form's limit is never this file's. */
  let visitors = 0;
  const visitor = () => ({
    'x-site-key': process.env.SITE_API_KEY!,
    'x-visitor-ip': `203.0.113.${(visitors += 1)}`,
    'x-visitor-agent': 'Mozilla/5.0 (iPhone)',
  });
  const server = () => request(app.getHttpServer());
  const get = (path: string, token = admin) => server().get(`${URL}${path}`).set(bearer(token));
  const post = (path: string, body: object = {}, token = admin) =>
    server().post(`${URL}${path}`).set(bearer(token)).send(body);
  const put = (path: string, body: object, token = admin) =>
    server().put(`${URL}${path}`).set(bearer(token)).send(body);
  const visit = (body: object) => server().post('/api/v1/site/marketing/visits').send(body);
  const jobs = () => app.get<InlineJobQueue>(JOB_QUEUE);
  const ask = async (body: object = {}) => {
    const res = await server()
      .post('/api/v1/site/messages')
      .set(visitor())
      .send({ name: 'نورة', mobile: '0551234567', body: 'أود معرفة الأسعار', ...body })
      .expect(202);
    await jobs().drain();
    return (res.body as { id: string }).id;
  };
  const makePage = async (body: object = {}) =>
    (await post('/pages', { template: 'service', title: 'عرض الشتاء', ...body }).expect(201))
      .body as Page;
  const report = async (path = '/report') =>
    (await get(`${path}?from=${TODAY}&to=${TODAY}`).expect(200)).body as {
      total: Record<string, number>;
      channels: { channel: string | null; leads: number; visits: number }[];
      data: { key: string; name: string; leads: number; pages: { id: string }[] }[];
    };

  beforeAll(async () => {
    app = await createTestApp((b) =>
      b
        .overrideProvider(CLOCK)
        .useValue(() => now)
        .overrideProvider(CONVERSION_HTTP)
        .useValue(http),
    );
  });
  beforeEach(async () => {
    now = new Date(`${TODAY}T09:00:00Z`);
    calls.length = 0;
    answer.status = 200;
    await resetDatabase(prisma);
    admin = await tokenFor(app, prisma, 'admin@example.com');
    viewer = await tokenFor(app, prisma, 'viewer@example.com');
    other = await tokenFor(app, prisma, 'other@example.com');
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('is the staff’s alone', async () => {
    const page = await makePage();
    const reads = [
      `/report?from=${TODAY}&to=${TODAY}`,
      `/campaigns?from=${TODAY}&to=${TODAY}`,
      '/campaigns/lookup',
      '/pages',
      '/pages/templates',
      `/pages/${page.id}`,
      `/pages/${page.id}/report`,
      '/connections',
      '/deliveries',
    ];
    for (const path of reads) {
      await server().get(`${URL}${path}`).expect(401);
      await get(path, other).expect(403);
      await get(path, viewer).expect(200);
    }
    // Who may look changes nothing.
    await post('/pages', { template: 'blank', title: 'صفحة' }, viewer).expect(403);
    await post(`/pages/${page.id}/duplicate`, {}, viewer).expect(403);
    await put(`/pages/${page.id}`, { campaign: 'x' }, viewer).expect(403);
    await server().delete(`${URL}/pages/${page.id}`).set(bearer(viewer)).expect(403);
    await put('/connections/webhook', { enabled: false }, viewer).expect(403);
    await post('/connections/webhook/test', {}, viewer).expect(403);
    await post('/connections/webhook/retry', {}, viewer).expect(403);
  });

  describe('visits', () => {
    it('are counted by what brought them, on the page they saw', async () => {
      const page = await makePage({ campaign: 'Winter Sale' });
      const source = { utmSource: 'snapchat', utmCampaign: 'winter-sale' };
      const seen = { isNew: true, isNewToPage: true, pageId: page.id, source };
      await visit(seen).expect(204);
      await visit(seen).expect(204);
      await visit({ isNew: false, isNewToPage: true, pageId: page.id }).expect(204);
      await visit({ isNew: true, isNewToPage: true }).expect(204);
      // Null is as good as left out: it says that nothing brought them.
      await visit({ isNew: false, isNewToPage: false, source: null }).expect(204);
      await server()
        .post('/api/v1/site/marketing/contacts')
        .send({ pageId: page.id, source })
        .expect(204);

      const { total, channels } = await report();
      expect(total).toMatchObject({ visits: 3, contacts: 1, leads: 0, leadRate: 0 });
      expect(channels).toMatchObject([
        { channel: 'snapchat', visits: 2 },
        { channel: 'direct', visits: 1 },
      ]);
      const { data } = (await get('/pages').expect(200)).body as { data: Page[] };
      expect(data).toMatchObject([{ id: page.id, numbers: { visits: 3, contacts: 1 } }]);
      const one = await get(`/pages/${page.id}/report?days=7`).expect(200);
      expect(one.body).toMatchObject({
        numbers: { visits: 3, contacts: 1 },
        sources: [
          { channel: 'snapchat', campaign: 'Winter Sale', visits: 2, contacts: 1 },
          { channel: 'direct', campaign: null, visits: 1 },
        ],
      });
      expect((one.body as { days: object[] }).days).toHaveLength(7);
    });

    it('take only what they are made of', async () => {
      for (const body of [
        {},
        { isNew: 'yes', isNewToPage: true },
        { isNew: true, isNewToPage: true, pageId: 'home' },
        { isNew: true, isNewToPage: true, source: { utmSource: 'x'.repeat(121) } },
        { isNew: true, isNewToPage: true, source: { click: 'something' } },
        { isNew: true, isNewToPage: true, source: { gclid: 'the click itself' } },
      ])
        await visit(body).expect(400);
      expect(await prisma.marketingVisit.count()).toBe(0);
    });
  });

  describe('requests', () => {
    it('keep where they came from, and are found by it', async () => {
      const id = await ask({ source: { utmSource: 'tiktok', utmCampaign: 'Winter Sale' } });
      await ask();
      const list = (query: string) =>
        server().get(`/api/v1/cms/messages?${query}`).set(bearer(admin)).expect(200);
      expect((await list('channel=tiktok')).body).toMatchObject({
        meta: { total: 1 },
        data: [{ id, source: { channel: 'tiktok', utmCampaign: 'Winter Sale' } }],
      });
      expect((await list('channel=google_ads')).body).toMatchObject({ meta: { total: 0 } });
      await server().get('/api/v1/cms/messages?channel=tv').set(bearer(admin)).expect(400);

      const { total, channels } = await report();
      expect(total.leads).toBe(2);
      expect(channels).toMatchObject([
        { channel: 'tiktok', leads: 1 },
        { channel: null, leads: 1 },
      ]);
    });

    it('are never refused over what their advert says', async () => {
      const wrong = { utmSource: 7, utmMedium: 'x'.repeat(900), gclid: null, nonsense: {} };
      const id = await ask({ source: wrong });
      const saved = await prisma.marketingConversion.findFirstOrThrow({ where: { entityId: id } });
      expect(saved.utmSource).toBeNull();
      expect(saved.utmMedium).toHaveLength(120);
      await ask({ source: 'not a source at all' });
    });

    it('go out of the report with their message', async () => {
      const id = await ask({ source: { utmSource: 'tiktok' } });
      expect((await report()).total.leads).toBe(1);
      await server().delete(`/api/v1/cms/messages/${id}`).set(bearer(admin)).expect(204);
      expect((await report()).total.leads).toBe(0);
    });

    it('stay with whoever pays days later: the payment is the same advert’s', async () => {
      const marketing = app.get<IMarketing>(MARKETING);
      const page = await makePage({ campaign: 'Winter Sale' });
      const from = await ask({
        pageId: page.id,
        source: { utmSource: 'snapchat', utmCampaign: 'winter-sale' },
      });
      const payment = {
        event: 'purchase',
        entityType: 'bookings',
        entityId: '00000000-0000-4000-8000-00000000b001',
        from,
      } as const;
      await marketing.happened({ ...payment, value: 115_000, reference: 'BK-1' });
      const { data } = await report('/campaigns');
      expect(data).toMatchObject([
        {
          key: 'winter-sale',
          name: 'Winter Sale',
          leads: 1,
          purchases: 1,
          revenue: 115_000,
          channels: [{ channel: 'snapchat', revenue: 115_000 }],
          pages: [{ id: page.id }],
        },
      ]);
      // Part of it given back: the same payment, worth less.
      await marketing.happened({ ...payment, value: 100_000 });
      expect((await report()).total).toMatchObject({ purchases: 1, revenue: 100_000 });
      await marketing.undone('purchase', payment.entityId);
      expect((await report()).total).toMatchObject({ purchases: 0, revenue: 0 });
    });
  });

  describe('campaigns’ pages', () => {
    it('start from a template, apart from the site’s own', async () => {
      const templates = await get('/pages/templates?locale=en').expect(200);
      expect((templates.body as { key: string }[]).map((t) => t.key)).toContain('offer');
      const page = await makePage({ campaign: 'Winter Sale', slug: 'winter' });
      expect(page).toMatchObject({ slug: 'winter', campaign: 'Winter Sale' });
      const body = await server()
        .get(`/api/v1/cms/pages/${page.id}`)
        .set(bearer(admin))
        .expect(200);
      expect(body.body).toMatchObject({ frame: 'minimal', noindex: true, status: 'draft' });

      const pages = async (query: string) =>
        (
          (await server().get(`/api/v1/cms/pages${query}`).set(bearer(admin)).expect(200)).body as {
            meta: { total: number };
          }
        ).meta.total;
      expect(await pages('')).toBe(1);
      expect(await pages('?campaign=true')).toBe(1);
      expect(await pages('?campaign=false')).toBe(0);

      const lookup = await get('/campaigns/lookup?search=WINTER').expect(200);
      expect(lookup.body).toMatchObject({ data: [{ id: 'winter-sale', label: 'Winter Sale' }] });
    });

    it('refuse what is not there, or taken', async () => {
      const bad = await post('/pages', { template: 'nope', title: 'صفحة' }).expect(400);
      expect((bad.body as ErrorBody).errors[0]).toMatchObject({ field: 'template' });
      await post('/pages', { template: 'blank' }).expect(400);
      await makePage({ slug: 'winter' });
      await post('/pages', { template: 'blank', title: 'أخرى', slug: 'winter' }).expect(409);
      const none = '00000000-0000-4000-8000-0000000000ff';
      await get(`/pages/${none}`).expect(404);
      await get(`/pages/${none}/report`).expect(404);
      await get('/pages/x').expect(400);
      await get('/pages?days=8').expect(400);
      await put(`/pages/${none}`, { campaign: 'x' }).expect(404);
      await post(`/pages/${none}/duplicate`).expect(404);
      await server().delete(`${URL}/pages/${none}`).set(bearer(admin)).expect(404);
    });

    it('are any page’s to become, and to stop being', async () => {
      const made = await server()
        .post('/api/v1/cms/pages')
        .set(bearer(admin))
        .send({ title: 'من نحن' })
        .expect(201);
      const { id } = made.body as { id: string };
      await get(`/pages/${id}`).expect(404);
      const saved = await put(`/pages/${id}`, { campaign: 'Winter Sale' }).expect(200);
      expect(saved.body).toMatchObject({ id, campaign: 'Winter Sale', audience: null });
      await put(`/pages/${id}`, { audience: 'الأمهات' }).expect(200);
      expect((await get(`/pages/${id}`).expect(200)).body).toMatchObject({
        campaign: 'Winter Sale',
        audience: 'الأمهات',
      });
      await put(`/pages/${id}`, { campaign: null }).expect(200);
      expect((await get(`/pages/${id}`).expect(200)).body).toMatchObject({ campaign: null });
      await server().delete(`${URL}/pages/${id}`).set(bearer(admin)).expect(204);
      await get(`/pages/${id}`).expect(404);
      await server().get(`/api/v1/cms/pages/${id}`).set(bearer(admin)).expect(200);
    });

    it('are copied for another campaign', async () => {
      const page = await makePage({ campaign: 'Winter Sale', audience: 'الأمهات' });
      const copy = await post(`/pages/${page.id}/duplicate`).expect(201);
      expect(copy.body).toMatchObject({ campaign: null, audience: 'الأمهات', status: 'draft' });
      expect((copy.body as Page).id).not.toBe(page.id);
    });
  });

  describe('the report', () => {
    it('is of days that make a period', async () => {
      for (const query of [
        '',
        '?from=2026-12-25',
        '?from=25/12/2026&to=26/12/2026',
        '?from=2026-02-30&to=2026-03-01',
        '?from=2026-12-25&to=2026-12-24',
        '?from=2025-01-01&to=2026-12-25',
      ]) {
        await get(`/report${query}`).expect(400);
        await get(`/campaigns${query}`).expect(400);
      }
      await get(`/campaigns?from=${TODAY}&to=${TODAY}&channel=tv`).expect(400);
    });

    it('spreads what was spent over its days', async () => {
      await prisma.marketingSpend.create({
        data: {
          channel: 'snapchat',
          campaign: 'Winter Sale',
          startsOn: new Date('2026-12-16'),
          endsOn: new Date(TODAY),
          amount: 100_000n,
          clicks: 40,
        },
      });
      await ask({ source: { utmSource: 'snapchat', utmCampaign: 'winter-sale' } });
      const { total } = await report();
      expect(total).toMatchObject({ spend: 10_000, clicks: 4, leads: 1, costPerLead: 10_000 });
      const { data } = await report('/campaigns');
      expect(data).toMatchObject([{ key: 'winter-sale', name: 'Winter Sale', leads: 1 }]);
    });
  });

  describe('the ad platforms', () => {
    const connect = (body: object = {}) =>
      put('/connections/webhook', { url: 'https://8.8.8.8/hook', enabled: true, ...body });

    it('are told of each request once, by a job', async () => {
      await connect({ secret: 'shared-secret' }).expect(200);
      const id = await ask({ source: { utmSource: 'snapchat', landingPath: '/winter' } });
      expect(calls).toHaveLength(1);
      expect(calls[0]!.url).toBe('https://8.8.8.8/hook');
      expect(calls[0]!.headers['x-webhook-signature']).toMatch(/^t=\d+,v1=[0-9a-f]+$/);
      expect(JSON.parse(calls[0]!.body)).toMatchObject({
        event: 'lead',
        id,
        name: 'نورة',
        phone: '+966551234567',
        channel: 'snapchat',
        url: 'http://localhost:5174/winter',
      });
      const deliveries = await get('/deliveries?provider=webhook&status=sent').expect(200);
      expect(deliveries.body).toMatchObject({
        meta: { total: 1 },
        data: [{ provider: 'webhook', event: 'lead', entityId: id, attempts: 1, error: null }],
      });
      await get('/deliveries?provider=radio').expect(400);
    });

    it('keep a secret nobody reads back, and say what each lacks', async () => {
      const saved = await connect({ secret: 'shared-secret' }).expect(200);
      expect(saved.body).toMatchObject({ provider: 'webhook', hasSecret: true, ready: true });
      const all = await get('/connections').expect(200);
      expect(all.text).not.toContain('shared-secret');
      expect(all.body).toMatchObject([
        { provider: 'meta', enabled: false, ready: false, needsTestCode: true },
        { provider: 'tiktok' },
        { provider: 'snapchat' },
        { provider: 'ga4', events: ['purchase'] },
        { provider: 'webhook', enabled: true },
      ]);
      const row = await prisma.marketingConnection.findFirstOrThrow();
      expect(row.secret).not.toContain('shared-secret');
      // rawasi:feature audit
      const log = await prisma.auditLog.findMany({ where: { entityType: 'marketing' } });
      expect(log).toHaveLength(1);
      expect(JSON.stringify(log)).not.toContain('shared-secret');
      // rawasi:end audit
    });

    it('are turned on only with all they need', async () => {
      const refused = await put('/connections/meta', { enabled: true }).expect(409);
      expect((refused.body as ErrorBody).errors[0]!.code).toBe('MARKETING_CONNECTION_INCOMPLETE');
      const inside = await connect({ url: 'https://127.0.0.1/hook' }).expect(400);
      expect((inside.body as ErrorBody).errors[0]!.field).toBe('url');
      await connect({ url: 'http://example.com/hook' }).expect(400);
      await put('/connections/radio', { enabled: false }).expect(400);
      await post('/connections/webhook/test').expect(409);

      await server()
        .put('/api/v1/cms/tracking')
        .set(bearer(admin))
        .send({
          codes: { metaPixel: '1234567890123456' },
          consent: { mode: 'ask', text: null, link: null },
        })
        .expect(200);
      await put('/connections/meta', { enabled: true, secret: 'an-access-token' }).expect(200);
      const code = await post('/connections/meta/test').expect(409);
      expect((code.body as ErrorBody).errors[0]).toMatchObject({
        code: 'MARKETING_TEST_CODE_NEEDED',
        field: 'testCode',
      });
      expect(calls).toHaveLength(0);
    });

    it('are tried with someone made up, and tried again when they refused', async () => {
      await connect().expect(200);
      const tried = await post('/connections/webhook/test').expect(200);
      expect(tried.body).toEqual({ ok: true, problem: null });
      expect(JSON.parse(calls[0]!.body)).toMatchObject({ test: true });

      answer.status = 400;
      const id = await ask();
      const failed = await get('/deliveries?status=failed').expect(200);
      expect(failed.body).toMatchObject({ data: [{ entityId: id, status: 'failed' }] });
      const [webhook] = (
        (await get('/connections').expect(200)).body as { provider: string; failed: number }[]
      ).filter((c) => c.provider === 'webhook');
      expect(webhook!.failed).toBe(1);

      answer.status = 200;
      expect((await post('/connections/webhook/retry').expect(200)).body).toEqual({ count: 1 });
      await jobs().drain();
      expect((await get('/deliveries?status=failed').expect(200)).body).toMatchObject({
        meta: { total: 0 },
      });
      expect((await post('/connections/webhook/retry').expect(200)).body).toEqual({ count: 0 });
    });

    it('are told nothing of a visitor who did not agree, and forget who did in time', async () => {
      const kept = async (consent: string) => {
        const id = await ask({ source: { gclid: 'click-1', consent } });
        return (await prisma.marketingConversion.findFirstOrThrow({ where: { entityId: id } }))
          .signals;
      };
      expect(await kept('denied')).toBeNull();
      expect(await kept('granted')).toMatchObject({
        gclid: 'click-1',
        userAgent: 'Mozilla/5.0 (iPhone)',
      });
      now = new Date('2027-07-25T09:00:00Z');
      await jobs().enqueue(PRUNE_AD_SIGNALS, {});
      await jobs().drain();
      const rows = await prisma.marketingConversion.findMany();
      expect(rows.map((r) => r.signals)).toEqual([null, null]);
      expect(rows.map((r) => r.channel)).toEqual(['google_ads', 'google_ads']);
    });
  });
});
