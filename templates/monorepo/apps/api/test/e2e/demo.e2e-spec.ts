import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fillDemo } from '../../prisma/demo';
// rawasi:feature places
import { seedPlaces } from '../../prisma/places';
// rawasi:end places
import { PrismaService } from '../../src/database/prisma.service';
import { Prisma } from '../../src/generated/prisma';
// rawasi:feature cms
import {
  // rawasi:feature marketing
  addCivilDays,
  // rawasi:end marketing
  businessToday,
} from '@rawasi/shared';
// rawasi:end cms
// rawasi:feature marketing
import type { MarketingReportDto } from '../../src/modules/marketing/report/dto/report.dto';
// rawasi:end marketing
import { bearer, createTestApp, PASSWORD, resetDatabase, signIn, tokenFor } from './harness';

const ARABIC = /[\u0621-\u064a]/;

/** The made-up data of `pnpm db:demo`, as the apps read it. */
describe('demo data', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let people: { email: string; who: string }[];

  const fill = async () =>
    (
      await fillDemo({
        prisma,
        now: new Date(),
        adminEmail: 'admin@example.com',
        password: PASSWORD,
      })
    ).signIn;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await resetDatabase(prisma);
    // rawasi:feature places
    // As `pnpm db:seed` leaves it: a module's records may be in a city.
    await seedPlaces(prisma);
    // rawasi:end places
    people = await fill();
  });
  afterAll(async () => {
    await app.close();
  });

  const get = async (path: string, token: string) =>
    (await request(app.getHttpServer()).get(`/api/v1/${path}`).set(bearer(token)).expect(200))
      .body as { data: Record<string, unknown>[]; meta: { total: number } };
  const texts = (page: { data: Record<string, unknown>[] }, field: string) =>
    page.data.map((row) => String(row[field]));

  /** How many rows each table has, a module's own (`make:module` gives it a part) too. */
  const counts = async () => {
    const all: Record<string, number> = {};
    for (const model of Object.values(Prisma.ModelName)) {
      const table = `${model.charAt(0).toLowerCase()}${model.slice(1)}` as 'user';
      all[model] = await prisma[table].count();
    }
    return all;
  };

  it('adds nothing twice: a second run changes no table', async () => {
    const before = await counts();
    expect(await fill()).toEqual(people);
    expect(await counts()).toEqual(before);
  });

  it('knows someone again whose email was changed since', async () => {
    const before = await counts();
    const { email } = people.at(-1)!;
    const change = (from: string, to: string) =>
      prisma.user.update({ where: { email: from }, data: { email: to } });
    await change(email, 'changed@example.com');
    expect((await fill()).at(-1)!.email).toBe('changed@example.com');
    expect(await counts()).toEqual(before);
    await change('changed@example.com', email);
  });

  it('is people with Arabic names, who sign in with the administrator’s password', async () => {
    const admin = await tokenFor(app, prisma, 'admin@example.com');
    const names = texts(await get('platform/users?limit=100', admin), 'name');
    expect(names.filter((name) => ARABIC.test(name)).length).toBeGreaterThan(15);
    for (const { email } of people) await signIn(app, email);
  });
  // rawasi:feature organizations

  it('fills the administrator’s organization and makes customers of its own', async () => {
    const admin = await tokenFor(app, prisma, 'admin@example.com');
    const organizations = await get('platform/organizations?limit=100', admin);
    const customers = organizations.data.filter((o) => ARABIC.test(String(o.name)));
    expect(customers).toHaveLength(8);
    expect(customers.filter((o) => o.isActive === false)).toHaveLength(1);

    const members = await get('members?limit=100', admin);
    expect(texts(members, 'name').filter((name) => ARABIC.test(name))).toHaveLength(14);
    const teams = await get('teams', admin);
    expect(teams.data).toHaveLength(4);
    expect(teams.data.every((t) => Number(t.membersCount) >= 2)).toBe(true);
    expect((await get('invitations', admin)).meta.total).toBe(3);
  });
  // rawasi:end organizations
  // rawasi:feature cms

  it('writes the site’s blog: what is out, what is coming, what is not finished', async () => {
    const admin = await tokenFor(app, prisma, 'admin@example.com');
    const site = await request(app.getHttpServer()).get('/api/v1/site/posts').expect(200);
    const live = texts(site.body as { data: Record<string, unknown>[] }, 'title');
    expect(live).toContain('افتتحنا فرعنا الجديد في الدمام');
    expect(live).not.toContain('نشارك في المعرض السنوي');
    expect(live).not.toContain('دليل الموظف الجديد');
    expect(texts(await get('cms/posts', admin), 'title')).toEqual(
      expect.arrayContaining([...live, 'نشارك في المعرض السنوي', 'دليل الموظف الجديد']),
    );
    expect((await get('cms/messages?status=new', admin)).meta.total).toBe(3);
    const visits = await request(app.getHttpServer())
      .get('/api/v1/cms/visits?days=30')
      .set(bearer(admin))
      .expect(200);
    const { visits: now, previousVisits: before } = visits.body as Record<string, number>;
    expect(before).toBeGreaterThan(1000);
    expect(now).toBeGreaterThan(before!);
  });

  it('gives a site opened and written to before it the visits of the days before', async () => {
    const day = new Date(`${businessToday(new Date())}T00:00:00Z`);
    await prisma.cmsVisit.deleteMany();
    await prisma.cmsVisit.create({ data: { day, visits: 1, views: 1 } });
    await fill();
    const { visits } = (await prisma.cmsVisit.aggregate({ _sum: { visits: true } }))._sum;
    expect(visits).toBeGreaterThan(5000);
    expect(await prisma.cmsVisit.findUnique({ where: { day } })).toMatchObject({ visits: 1 });
  });
  // rawasi:end cms
  // rawasi:feature follow-ups
  // rawasi:feature cms

  it('gives the site’s messages to people to go back to, each with its story', async () => {
    const admin = await tokenFor(app, prisma, 'admin@example.com');
    const counted = await request(app.getHttpServer())
      .get('/api/v1/follow-ups/counts')
      .set(bearer(admin))
      .expect(200);
    const { now, late, coming, unplanned } = counted.body as Record<string, number>;
    expect(late).toBeGreaterThan(0);
    expect(now).toBeGreaterThan(late!);
    expect(coming).toBeGreaterThan(0);
    // The three nobody has read are nobody's.
    expect(unplanned).toBeGreaterThan(3);
    expect((await get('follow-ups?status=unplanned&assignee=none', admin)).meta.total).toBe(3);
    expect((await get('follow-ups?assignee=me', admin)).meta.total).toBeGreaterThan(0);

    const answerer = people.find((p) => p.who === 'خدمة العملاء')!;
    const token = await tokenFor(app, prisma, answerer.email);
    const [done] = (await get('follow-ups?status=done', token)).data;
    const story = await get(`follow-ups/cms-messages/${String(done!.entityId)}/entries`, token);
    expect(texts(story, 'kind')).toEqual(expect.arrayContaining(['done', 'planned', 'assigned']));
    expect(texts(story, 'kind')[0]).toBe('done');
    expect(new Date(String(story.data[0]!.createdAt)).getTime()).toBeLessThanOrEqual(Date.now());
  });
  // rawasi:end cms
  // rawasi:end follow-ups
  // rawasi:feature marketing

  it('runs campaigns: their pages, who came and who asked, and what that cost', async () => {
    const admin = await tokenFor(app, prisma, 'admin@example.com');
    const pages = await get('marketing/pages?days=90', admin);
    expect(pages.data).toHaveLength(3);
    for (const { state, numbers } of pages.data) {
      const { visits, leads } = numbers as Record<string, number>;
      // The one still being written brought nobody.
      expect(visits! > 100 && leads! > 0).toBe(state === 'published');
    }
    const today = businessToday(new Date());
    const report = await request(app.getHttpServer())
      .get(`/api/v1/marketing/report?from=${addCivilDays(today, -29)}&to=${today}`)
      .set(bearer(admin))
      .expect(200);
    const { total, previous, channels } = report.body as MarketingReportDto;
    // Each lead is a request from the site, of who asked in a campaign's page.
    expect(total.leads).toBe(channels.reduce((sum, c) => sum + c.leads, 0));
    expect(previous.visits).toBeGreaterThan(0);
    expect(channels.find((c) => c.channel === 'snapchat')).toMatchObject({
      costPerLead: expect.any(Number) as number,
    });
    const requests = await get('cms/messages?channel=snapchat&limit=1', admin);
    expect(requests.data[0]).toMatchObject({ source: { channel: 'snapchat' } });
  });
  // rawasi:end marketing
});
