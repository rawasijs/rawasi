import type { INestApplication } from '@nestjs/common';
import { JOB_QUEUE, type InlineJobQueue } from '@rawasi/nest-jobs';
import { PRUNE_MISSING_PATHS } from '../../src/modules/cms/missing/jobs/prune-missing-paths.job';
import { PrismaClient } from '../../src/generated/prisma';
import { FILE_PIECE } from '../../src/modules/cms/site/site.service';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  bearer,
  createTestApp,
  pngOf,
  resetDatabase,
  sent,
  tokenFor,
  type ErrorBody,
} from './harness';

/** An answer's bytes, whatever its type. */
const binary = (res: request.Response, done: (e: Error | null, body: Buffer) => void) => {
  const chunks: Buffer[] = [];
  const stream = res as unknown as NodeJS.ReadableStream;
  stream.on('data', (c: Buffer) => chunks.push(c));
  stream.on('end', () => done(null, Buffer.concat(chunks)));
};

describe('cms site: settings, menus, home, redirects and contact messages', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  let admin: string;
  let viewer: string;
  const http = () => request(app.getHttpServer());
  const errors = (res: { body: unknown }) => (res.body as ErrorBody).errors;

  const page = async (body: Record<string, unknown>) => {
    const created = (
      await http().post('/api/v1/cms/pages').set(bearer(admin)).send(body).expect(201)
    ).body as {
      id: string;
    };
    await http()
      .post(`/api/v1/cms/pages/${created.id}/publish`)
      .set(bearer(admin))
      .send({})
      .expect(200);
    return created;
  };

  beforeAll(async () => {
    await resetDatabase(prisma);
    app = await createTestApp();
    admin = await tokenFor(app, prisma, 'admin@example.com');
    viewer = await tokenFor(app, prisma, 'viewer@example.com');
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('starts from the app’s name, then keeps the site’s details in both languages', async () => {
    const before = (await http().get('/api/v1/cms/settings').set(bearer(viewer)).expect(200))
      .body as Record<string, unknown>;
    expect(before).toMatchObject({
      name: { ar: 'التطبيق', en: null },
      siteUrl: 'http://localhost:5174',
      updatedAt: null,
    });
    const logo = (
      await http()
        .post('/api/v1/cms/media')
        .set(bearer(admin))
        .attach('file', pngOf(400, 120), 'logo.png')
        .expect(201)
    ).body as { id: string };
    const home = await page({
      title: 'الرئيسية',
      slug: 'home',
      blocks: [{ type: 'paragraph', text: 'أهلًا' }],
    });
    await page({ title: 'Home', slug: 'home', locale: 'en', translationOfId: home.id });
    const body = {
      name: { ar: 'رواسي', en: 'Rawasi' },
      tagline: { ar: 'أساس ثابت لمشاريعك' },
      address: { ar: 'الرياض', en: '' },
      logoId: logo.id,
      homePageId: home.id,
      email: 'Info@Example.com',
      whatsapp: '0551234567',
      social: { x: 'https://x.com/rawasi', instagram: '' },
    };
    await http().put('/api/v1/cms/settings').set(bearer(viewer)).send(body).expect(403);
    const saved = (
      await http().put('/api/v1/cms/settings').set(bearer(admin)).send(body).expect(200)
    ).body as Record<string, unknown>;
    expect(saved).toMatchObject({
      name: { ar: 'رواسي', en: 'Rawasi' },
      tagline: { ar: 'أساس ثابت لمشاريعك', en: null },
      address: { ar: 'الرياض', en: null },
      logo: { id: logo.id, width: 400, height: 120 },
      homePage: { id: home.id, slug: 'home' },
      email: 'info@example.com',
      whatsapp: '+966551234567',
      social: { x: 'https://x.com/rawasi' },
    });
    const bad = await http()
      .put('/api/v1/cms/settings')
      .set(bearer(admin))
      .send({ ...body, social: { x: 'javascript:alert(1)' }, whatsapp: '12345' })
      .expect(400);
    expect(
      errors(bad)
        .map((e) => e.field)
        .sort(),
    ).toEqual(['social.x', 'whatsapp']);
    await http()
      .put('/api/v1/cms/settings')
      .set(bearer(admin))
      .send({ ...body, name: { ar: '' } })
      .expect(400);
  });

  it('lists the offices, each with its place on Google Maps, in the language asked', async () => {
    const kept = (await http().get('/api/v1/cms/settings').set(bearer(admin)).expect(200))
      .body as Record<string, unknown> & { homePage: { id: string } };
    const { name, tagline, address, email, whatsapp, social, homePage } = kept;
    const details = { name, tagline, address, email, whatsapp, social, homePageId: homePage.id };
    const put = (offices?: unknown) =>
      http()
        .put('/api/v1/cms/settings')
        .set(bearer(admin))
        .send({ ...details, offices });
    const pb = '!1m18!2d46.6753!3d24.7136';
    const office = {
      name: { ar: 'فرع الرياض', en: 'Riyadh' },
      address: { ar: 'حي العليا' },
      mapUrl: 'https://maps.app.goo.gl/a1',
      phone: '0112345678',
    };
    const embed = {
      name: { ar: 'فرع جدة' },
      mapUrl: `<iframe src="https://www.google.com/maps/embed?pb=${pb}" width="600"></iframe>`,
    };
    expect((await put([office, embed]).expect(200)).body).toMatchObject({
      offices: [
        { ...office, address: { ar: 'حي العليا', en: null } },
        { name: { ar: 'فرع جدة', en: null }, address: null, phone: null },
      ],
    });
    const site = async (locale: string) =>
      (await http().get(`/api/v1/site?locale=${locale}`).expect(200)).body as {
        offices: { mapUrl: string }[];
      };
    const { offices } = await site('en');
    expect(offices[0]).toEqual({ ...office, name: 'Riyadh', address: 'حي العليا' });
    // The code of «Embed a map» opens only inside a page: the visitor gets a link to the place.
    expect(offices[1]!.mapUrl).toMatch(
      /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=24\.7136/,
    );
    // Saved without them (the identity's page does), they stay.
    await put().expect(200);
    expect((await site('ar')).offices).toHaveLength(2);
    const wrong = await put([{ ...office, mapUrl: 'https://example.com/maps' }]).expect(400);
    expect(errors(wrong)[0]).toMatchObject({ field: 'offices.0.mapUrl' });
    await put(Array(11).fill(office)).expect(400);
    await put([]).expect(200);
    expect((await site('ar')).offices).toEqual([]);
  });

  it('keeps a menu per language, two levels of checked links', async () => {
    const items = [
      { label: 'من نحن', href: '/about' },
      {
        label: 'الخدمات',
        href: '/services',
        children: [{ label: 'الاستشارات', href: '/consulting' }],
      },
    ];
    await http().put('/api/v1/cms/menus/header/ar').set(bearer(viewer)).send({ items }).expect(403);
    const saved = (
      await http().put('/api/v1/cms/menus/header/ar').set(bearer(admin)).send({ items }).expect(200)
    ).body as {
      items: unknown[];
    };
    expect(saved.items).toEqual(items);
    const wrong = await http()
      .put('/api/v1/cms/menus/footer/ar')
      .set(bearer(admin))
      .send({ items: [{ label: 'x', href: 'javascript:alert(1)' }] })
      .expect(400);
    expect(errors(wrong)[0]).toMatchObject({ code: 'CMS_MENU_INVALID', field: 'items.0.href' });
    await http().put('/api/v1/cms/menus/sidebar/ar').set(bearer(admin)).send({ items }).expect(400);
    const menus = (await http().get('/api/v1/cms/menus').set(bearer(viewer)).expect(200)).body as {
      key: string;
      locale: string;
    }[];
    expect(menus.map((m) => `${m.key}/${m.locale}`)).toEqual([
      'header/ar',
      'header/en',
      'footer/ar',
      'footer/en',
    ]);
  });

  it('gives the site its details, menus and home page in the language asked', async () => {
    const ar = (await http().get('/api/v1/site').expect(200)).body as Record<string, unknown> & {
      menus: { header: unknown[]; footer: unknown[] };
    };
    expect(ar).toMatchObject({
      locale: 'ar',
      name: 'رواسي',
      tagline: 'أساس ثابت لمشاريعك',
      whatsapp: '+966551234567',
    });
    expect(ar.menus.header).toHaveLength(2);
    expect(ar.menus.footer).toEqual([]);
    const en = (await http().get('/api/v1/site?locale=en').expect(200)).body as Record<
      string,
      unknown
    >;
    // English falls back to Arabic where it has no text of its own.
    expect(en).toMatchObject({
      locale: 'en',
      name: 'Rawasi',
      tagline: 'أساس ثابت لمشاريعك',
      address: 'الرياض',
    });
    const home = (await http().get('/api/v1/site/home').expect(200)).body as {
      page: { title: string };
    };
    expect(home.page.title).toBe('الرئيسية');
    const enHome = (await http().get('/api/v1/site/home?locale=en').expect(200)).body as {
      page: { title: string; alternates: unknown[] };
    };
    expect(enHome.page).toMatchObject({
      title: 'Home',
      alternates: [{ locale: 'ar', slug: 'home' }],
    });
    // The home page's own address is the site's root: flagged, and out of the sitemap.
    const own = (await http().get('/api/v1/site/pages/home').expect(200)).body as {
      isHome: boolean;
    };
    expect(own.isHome).toBe(true);
    const map = (await http().get('/api/v1/site/sitemap').expect(200)).body as { slug: string }[];
    expect(map.map((e) => e.slug)).not.toContain('home');
    await http().get('/api/v1/site?locale=fr').expect(400);
  });

  it('sends old addresses on, as added in the admin', async () => {
    const create = (fromPath: string, toPath: string) =>
      http().post('/api/v1/cms/redirects').set(bearer(admin)).send({ fromPath, toPath });
    const r = (await create('/about-us.html/', '/من-نحن').expect(201)).body as {
      id: string;
      fromPath: string;
    };
    expect(r.fromPath).toBe('/about-us.html');
    await create('/%D9%82%D8%AF%D9%8A%D9%85', 'https://example.com/new').expect(201);
    expect(errors(await create('/about-us.html', '/x').expect(409))[0]!.code).toBe(
      'CMS_REDIRECT_TAKEN',
    );
    expect(errors(await create('about', '/x').expect(400))[0]!.field).toBe('fromPath');
    expect(errors(await create('/a', 'javascript:alert(1)').expect(400))[0]!.field).toBe('toPath');
    expect(errors(await create('/a', '/a/').expect(400))[0]!.field).toBe('toPath');
    const to = async (path: string) =>
      (
        (
          await http()
            .get(`/api/v1/site/redirect?path=${encodeURIComponent(path)}`)
            .expect(200)
        ).body as { to: string }
      ).to;
    expect(await to('/about-us.html?ref=google')).toBe('/من-نحن');
    expect(await to('/قديم')).toBe('https://example.com/new');
    expect(await to('/%D9%82%D8%AF%D9%8A%D9%85')).toBe('https://example.com/new');
    await http().get('/api/v1/site/redirect?path=/nothing').expect(404);
    // Asked for by what looks for ways in: not found, never a failure of the database.
    for (const path of ['redirect?path=/%2500', 'redirect?path=/%00a', 'pages/%00', 'posts/a%00b'])
      await http().get(`/api/v1/site/${path}`).expect(404);
    const list = (await http().get('/api/v1/cms/redirects').set(bearer(viewer)).expect(200))
      .body as { meta: { total: number } };
    expect(list.meta.total).toBe(2);
    const one = () => http().get(`/api/v1/cms/redirects/${r.id}`).set(bearer(viewer));
    expect((await one().expect(200)).body).toMatchObject({ fromPath: '/about-us.html' });
    await http().delete(`/api/v1/cms/redirects/${r.id}`).set(bearer(viewer)).expect(403);
    await http().delete(`/api/v1/cms/redirects/${r.id}`).set(bearer(admin)).expect(204);
    await one().expect(404);
  });

  it('counts what visitors ask for in vain, until it leads somewhere or is forgotten', async () => {
    const ask = (path: string, referrer?: string) =>
      http().post('/api/v1/site/missing').send({ path, referrer }).expect(204);
    await ask('/%D8%B9%D8%B1%D9%88%D8%B6-2020/?utm_source=x', 'https://example.com/links?user=1');
    await Promise.all([ask('/عروض-2020'), ask('/عروض-2020/')]);
    await ask('/wp-login.php');
    await ask('/lost');
    const list = async (query = '') =>
      (
        (await http().get(`/api/v1/cms/missing-paths${query}`).set(bearer(admin)).expect(200))
          .body as { data: { id: string; path: string; hits: number; referrer: string | null }[] }
      ).data;
    expect(await list()).toEqual([
      expect.objectContaining({
        path: '/عروض-2020',
        hits: 3,
        referrer: 'https://example.com/links',
      }),
      expect.objectContaining({ path: '/lost', hits: 1, referrer: null }),
    ]);
    await http().get('/api/v1/cms/missing-paths').expect(401);

    await http()
      .post('/api/v1/cms/redirects')
      .set(bearer(admin))
      .send({ fromPath: '/عروض-2020', toPath: '/' })
      .expect(201);
    const [left, ...none] = await list();
    expect([left!.path, none]).toEqual(['/lost', []]);

    const jobs = app.get<InlineJobQueue>(JOB_QUEUE);
    await jobs.enqueue(PRUNE_MISSING_PATHS, {});
    await jobs.drain();
    expect(await list('?search=LOST')).toHaveLength(1);
    await prisma.cmsMissingPath.updateMany({ data: { lastSeenAt: new Date('2020-01-01') } });
    await jobs.enqueue(PRUNE_MISSING_PATHS, {});
    await jobs.drain();
    expect(await list()).toEqual([]);
    await http().delete(`/api/v1/cms/missing-paths/${left!.id}`).set(bearer(admin)).expect(404);
  });

  it('takes messages from the contact form, emails them to the site’s address', async () => {
    const send = (body: Record<string, unknown>) => http().post('/api/v1/site/messages').send(body);
    const kept = await send({
      name: 'سارة',
      email: 'sara@example.com',
      subject: 'استفسار',
      body: 'أود معرفة الأسعار.',
    }).expect(202);
    // A robot filled the hidden field: answered the same, kept by no one.
    const spam = await send({
      name: 'Bot',
      email: 'bot@example.com',
      body: 'Buy now!!!',
      website: 'http://spam.example',
    }).expect(202);
    expect(spam.body).toEqual({ id: expect.stringMatching(/^[0-9a-f-]{36}$/) as string });
    const none = await send({ name: 'نواف', body: 'رسالة بلا وسيلة رد' }).expect(400);
    expect(errors(none)[0]).toMatchObject({ code: 'CMS_MESSAGE_CONTACT_REQUIRED', field: 'email' });
    await send({ name: 'نواف', mobile: '0551234567', body: 'اتصلوا بي' }).expect(202);
    await send({ name: 'x', mobile: '123', body: 'hello there' }).expect(400);

    const { emails } = await sent(app);
    const notes = emails.filter((e) => e.to === 'info@example.com');
    expect(notes).toHaveLength(2);
    expect(notes[0]!.subject).toContain('استفسار');
    expect(notes[0]!.text).toContain('أود معرفة الأسعار.');

    const inbox = (
      await http().get('/api/v1/cms/messages?status=new').set(bearer(viewer)).expect(200)
    ).body as {
      data: { id: string; name: string; mobile: string | null }[];
      meta: { total: number };
    };
    expect(inbox.data.map((m) => m.name)).toEqual(['نواف', 'سارة']);
    expect(inbox.data[1]!.id).toBe((kept.body as { id: string }).id);
    expect(inbox.data[0]!.mobile).toBe('+966551234567');
    expect(JSON.stringify(inbox)).not.toMatch(/(?:search|sound)Text/);
    // By the sender's name in the other language, by the mobile, by what the message says.
    for (const [search, name] of [
      ['Sarah', 'سارة'],
      ['nawaf', 'نواف'],
      ['0551234567', 'نواف'],
      ['الاسعار', 'سارة'],
    ] as const) {
      const found = (
        await http().get('/api/v1/cms/messages').query({ search }).set(bearer(viewer)).expect(200)
      ).body as { data: { name: string }[] };
      expect(
        found.data.map((m) => m.name),
        search,
      ).toEqual([name]);
    }
    const id = inbox.data[1]!.id;
    await http()
      .patch(`/api/v1/cms/messages/${id}`)
      .set(bearer(viewer))
      .send({ read: true })
      .expect(403);
    const read = (
      await http()
        .patch(`/api/v1/cms/messages/${id}`)
        .set(bearer(admin))
        .send({ read: true })
        .expect(200)
    ).body as {
      readAt: string | null;
    };
    expect(read.readAt).not.toBeNull();
    expect(
      (
        (await http().get('/api/v1/cms/messages?status=new').set(bearer(admin)).expect(200))
          .body as { meta: { total: number } }
      ).meta.total,
    ).toBe(1);
    await http().delete(`/api/v1/cms/messages/${id}`).set(bearer(admin)).expect(204);
    await http().get(`/api/v1/cms/messages/${id}`).set(bearer(admin)).expect(404);
  });

  it('takes a page’s own form: a name and a number are enough, and the page is known', async () => {
    // As someone else: the messages above are counted against whoever sent them.
    const visitor = { 'x-site-key': process.env.SITE_API_KEY!, 'x-visitor-ip': '203.0.113.20' };
    const send = (body: Record<string, unknown>) =>
      http().post('/api/v1/site/messages').set(visitor).send(body);
    const offer = await page({
      title: 'عرض الشتاء',
      slug: 'winter',
      blocks: [
        {
          type: 'section',
          section: 'form',
          data: { title: 'احجز الآن', asks: 'short', thanks: 'نتصل بك اليوم' },
        },
        {
          type: 'section',
          section: 'offer',
          data: { title: 'خصم الشتاء', price: '299 ر.س', endsOn: '2026-12-31' },
        },
      ],
    });
    const from = { name: 'هند', mobile: '+971 50 123 4567', pageId: offer.id };
    const { id } = (await send(from).expect(202)).body as { id: string };
    // Written, however short; a name and a number are asked for all the same.
    await send({ ...from, name: 'ريم', body: 'نعم' }).expect(202);
    expect(errors(await send({ name: 'هند', pageId: offer.id }).expect(400))[0]).toMatchObject({
      code: 'CMS_MESSAGE_CONTACT_REQUIRED',
    });
    await send({ ...from, pageId: 'winter' }).expect(400);
    const alone = await send({ name: 'هند', mobile: '0551234567', body: 'نعم' }).expect(400);
    expect(errors(alone)[0]).toMatchObject({ field: 'body', meta: { rule: 'minLength' } });
    const bare = errors(await send({ name: 'هند', mobile: '0551234567' }).expect(400));
    expect([...new Set(bare.map((e) => e.field))]).toEqual(['body']);
    // One taken away while it was open: who wrote is not lost.
    await send({ ...from, name: 'عمر', pageId: offer.id.replace(/^.{8}/, '00000000') }).expect(202);

    const inbox = async (query: object) =>
      (
        (await http().get('/api/v1/cms/messages').query(query).set(bearer(viewer)).expect(200))
          .body as { data: { name: string; body: string; page: { title: string } | null }[] }
      ).data;
    expect((await inbox({ pageId: offer.id })).map((m) => m.name)).toEqual(['ريم', 'هند']);
    await http().get('/api/v1/cms/messages?pageId=x').set(bearer(viewer)).expect(400);
    const got = (await http().get(`/api/v1/cms/messages/${id}`).set(bearer(viewer)).expect(200))
      .body as object;
    expect(got).toMatchObject({
      ...{ name: 'هند', mobile: '+971501234567', body: '' },
      page: { id: offer.id, title: 'عرض الشتاء' },
    });
    expect(got).not.toHaveProperty('pageId');
    expect((await inbox({ search: 'عمر' }))[0]!.page).toBeNull();

    // The page goes, and what came from it stays.
    await http().delete(`/api/v1/cms/pages/${offer.id}`).set(bearer(admin)).expect(204);
    const kept = (await http().get(`/api/v1/cms/messages/${id}`).set(bearer(admin)).expect(200))
      .body as { name: string; page: unknown };
    expect(kept).toMatchObject({ name: 'هند', page: null });
  });

  it('counts the site’s visits by day, for those who may see its pages', async () => {
    const seen = (isNew: unknown) => http().post('/api/v1/site/visits').send({ isNew });
    await seen(true).expect(204);
    await Promise.all([seen(false).expect(204), seen(true).expect(204), seen(false).expect(204)]);
    await seen('yes').expect(400);

    await http().get('/api/v1/cms/visits').expect(401);
    const week = (await http().get('/api/v1/cms/visits?days=7').set(bearer(viewer)).expect(200))
      .body as { days: { day: string; visits: number; views: number }[] };
    expect(week).toMatchObject({ visits: 2, views: 4, previousVisits: 0 });
    expect(week.days).toHaveLength(7);
    expect(week.days.at(-1)).toMatchObject({ visits: 2, views: 4 });
    await http().get('/api/v1/cms/visits?days=8').set(bearer(viewer)).expect(400);
  });

  it('limits what one address may count in a minute', async () => {
    for (const [path, body] of [
      ['missing', { path: '/nowhere-at-all' }],
      ['visits', { isNew: false }],
    ] as const) {
      const counted = await http().post(`/api/v1/site/${path}`).send(body).expect(204);
      expect(counted.headers['x-ratelimit-limit']).toBe('300');
    }
    await prisma.cmsMissingPath.deleteMany();
  });

  describe('sections, films, the identity and search', () => {
    /** A film of `size` bytes, as its first bytes say. */
    const film = (size: number) => {
      const body = Buffer.alloc(size, 7);
      Buffer.from([0, 0, 0, 24]).copy(body);
      body.write('ftypisom', 4, 'ascii');
      return body;
    };
    let filmId: string;
    let filmUrl: string;
    let logoId: string;

    it('keeps a film with its first frame, and serves it a part at a time', async () => {
      const upload = (body: Buffer, name: string) =>
        http().post('/api/v1/cms/media').set(bearer(admin)).attach('file', body, name);
      const frame = (await upload(pngOf(640, 360), 'frame.png').expect(201)).body as { id: string };
      logoId = frame.id;
      const saved = (await upload(film(5000), 'cups.mp4').field('posterId', frame.id).expect(201))
        .body as { id: string; url: string; mime: string; poster: string };
      expect(saved).toMatchObject({ mime: 'video/mp4', poster: expect.any(String) as string });
      filmId = saved.id;
      filmUrl = new URL(saved.url).pathname;
      await http().delete(`/api/v1/cms/media/${frame.id}`).set(bearer(admin)).expect(409);
      const list = async (kind: string) =>
        (
          (await http().get(`/api/v1/cms/media?kind=${kind}`).set(bearer(admin)).expect(200))
            .body as { data: { id: string }[] }
        ).data.map((m) => m.id);
      expect(await list('film')).toEqual([filmId]);
      // A film's frame is not offered as a picture.
      expect(await list('visual')).not.toContain(frame.id);

      const part = await http().get(filmUrl).set('range', 'bytes=0-99').expect(206);
      expect(part.headers['content-range']).toBe('bytes 0-99/5000');
      expect((part.body as Buffer).length).toBe(100);
      const last = await http().get(filmUrl).set('range', 'bytes=-10').expect(206);
      expect(last.headers['content-range']).toBe('bytes 4990-4999/5000');
      const whole = await http().get(filmUrl).expect(200);
      expect(whole.headers['accept-ranges']).toBe('bytes');

      // A large one goes out a piece at a time, whole and from any byte to the end.
      const bytes = film(3 * FILE_PIECE + 7);
      bytes.forEach((_, i) => i > 64 && (bytes[i] = i % 251));
      const large = (await upload(bytes, 'long.mp4').expect(201)).body as {
        id: string;
        url: string;
      };
      const at = new URL(large.url).pathname;
      const all = await http().get(at).buffer(true).parse(binary).expect(200);
      expect(all.headers['content-length']).toBe(String(bytes.length));
      expect(bytes.equals(all.body as Buffer)).toBe(true);
      const rest = await http().get(at).set('range', 'bytes=100-').buffer(true).parse(binary);
      expect(rest.status).toBe(206);
      expect(rest.headers['content-range']).toBe(`bytes 100-${bytes.length - 1}/${bytes.length}`);
      expect(bytes.subarray(100).equals(rest.body as Buffer)).toBe(true);
      await http().delete(`/api/v1/cms/media/${large.id}`).set(bearer(admin)).expect(204);
    });

    it('builds a page from sections, and shows visitors only the live ones', async () => {
      const types = (await http().get('/api/v1/cms/sections').set(bearer(viewer)).expect(200))
        .body as { siteUrl: string; sections: { type: string }[] };
      expect(types.siteUrl).toMatch(/^http/);
      expect(types.sections.map((t) => t.type)).toEqual(
        expect.arrayContaining(['scenes', 'film', 'plans']),
      );

      const section = (title: string, style = {}, media = filmId) => ({
        type: 'section',
        section: 'film',
        data: { media: { id: media, x: 30, y: 50 }, title },
        style,
      });
      const bad = await http()
        .post('/api/v1/cms/pages')
        .set(bearer(admin))
        .send({ title: 'x', blocks: [section('')] })
        .expect(400);
      expect(errors(bad)[0]).toMatchObject({
        code: 'CMS_BLOCK_INVALID',
        field: 'blocks.0.data.title',
      });
      await page({
        title: 'القصة',
        slug: 'story',
        blocks: [
          { ...section('ظاهر'), phone: { media: { id: logoId, x: 50, y: 10 }, title: 'للجوال' } },
          section('مخفي', { hidden: true }),
          section('انتهى', { to: '2020-01-01T00:00:00Z' }),
        ],
      });
      const shown = (await http().get('/api/v1/site/pages/story').expect(200)).body as {
        blocks: { data: { title: string }; phone?: object }[];
        media: { id: string; poster: string | null }[];
      };
      expect(shown.blocks.map((b) => b.data.title)).toEqual(['ظاهر']);
      // What phones show of their own, its file with the others.
      expect(shown.blocks[0]).toMatchObject({ phone: { title: 'للجوال' } });
      expect(shown.media).toHaveLength(2);
      expect(shown.media).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ id: filmId, poster: expect.any(String) as string }),
          expect.objectContaining({ id: logoId }),
        ]),
      );
      const missing = await http()
        .post('/api/v1/cms/pages')
        .set(bearer(admin))
        .send({
          title: 'y',
          blocks: [{ ...section('x'), phone: { media: { id: crypto.randomUUID(), x: 1, y: 1 } } }],
        })
        .expect(400);
      expect(errors(missing).map((e) => e.field)).toContain('blocks.0.phone.media');
      expect(JSON.stringify(shown)).not.toContain('مخفي');
    });

    it('wears the identity saved from the admin, in each language', async () => {
      const look = (await http().get('/api/v1/cms/look').set(bearer(viewer)).expect(200))
        .body as Record<string, unknown> & { header: object; footer: object };
      expect(look).toMatchObject({
        brand: null,
        corners: 'soft',
        footer: {
          rows: [
            {
              layout: '1-1-1-1',
              cells: [
                { items: [{ kind: 'about' }] },
                { items: [{ kind: 'links' }] },
                { items: [{ kind: 'contact' }] },
                { items: [{ kind: 'social' }] },
              ],
            },
          ],
        },
      });
      // What its buttons open: none yet.
      expect(look.links).toEqual([]);
      const { logo: _logo, darkLogo: _dark, icon: _icon, links: _links, ...choices } = look;
      const next = {
        ...choices,
        brand: '#0F766E',
        logoId,
        iconId: logoId,
        header: {
          ...look.header,
          ground: 'dark',
          menuSpace: 'wide',
          menuAlign: 'center',
          button: { label: { ar: 'ابدأ', en: 'Start' }, href: '/contact' },
        },
        footer: {
          ...look.footer,
          rows: [
            {
              layout: '2-1',
              ground: 'inherit',
              space: 'wide',
              cells: [
                {
                  phoneHidden: false,
                  items: [
                    {
                      kind: 'text',
                      title: { ar: 'عنّا', en: 'About' },
                      text: { ar: 'نص', en: 'Words' },
                    },
                    {
                      kind: 'button',
                      button: { label: { ar: 'اطلب', en: null }, href: '/contact' },
                    },
                  ],
                },
                // One cell more than `2-1` has: left out.
                {
                  phoneHidden: true,
                  items: [{ kind: 'hours', title: { ar: 'نستقبلكم', en: null } }],
                },
                { phoneHidden: false, items: [{ kind: 'links' }] },
              ],
            },
          ],
        },
      };
      const items = [
        {
          kind: 'licences',
          licences: [{ name: { ar: 'السجل التجاري' }, number: '1010101010', mediaId: logoId }],
        },
        { kind: 'images', size: 'small', images: [{ mediaId: logoId, href: '/contact' }] },
        {
          kind: 'map',
          map: { url: 'https://www.google.com/maps/@24.71,46.67,15z', show: true },
        },
      ];
      const put = (body: object) => http().put('/api/v1/cms/look').set(bearer(admin)).send(body);
      await http().put('/api/v1/cms/look').set(bearer(viewer)).send(next).expect(403);
      expect((await put(next).expect(200)).body).toMatchObject({
        links: [{ path: '/contact', kind: 'own', title: 'تواصل معنا', state: 'open' }],
      });
      const site = async (locale: string) =>
        (await http().get(`/api/v1/site?locale=${locale}`).expect(200)).body as {
          logo: { id: string };
          look: { brand: string; icon: object; header: object; footer: object };
        };
      expect(await site('en')).toMatchObject({
        logo: { id: logoId },
        look: {
          brand: '#0F766E',
          icon: { id: logoId },
          header: {
            ground: 'dark',
            menuSpace: 'wide',
            menuSize: 'normal',
            menuAlign: 'center',
            // Chosen once for both languages: it leads to the page in this one.
            button: { label: 'Start', href: '/en/contact' },
          },
          // In the order chosen, each in the language asked (Arabic where none is written).
          footer: {
            rows: [
              {
                layout: '2-1',
                space: 'wide',
                cells: [
                  {
                    items: [
                      { kind: 'text', title: 'About', text: 'Words' },
                      { kind: 'button', button: { label: 'اطلب', href: '/en/contact' } },
                    ],
                  },
                  { phoneHidden: true, items: [{ kind: 'hours', title: 'نستقبلكم' }] },
                ],
              },
            ],
          },
        },
      });
      for (const [change, field] of [
        [{ brand: 'teal' }, 'brand'],
        [{ textFont: 'Comic Sans' }, 'textFont'],
        [{ logoId: filmId }, 'logoId'],
        [{ header: { ...next.header, menuSpace: 'huge' } }, 'header.menuSpace'],
        [
          { footer: { ...next.footer, rows: [{ ...next.footer.rows[0]!, layout: '3-1' }] } },
          'footer.rows.0.layout',
        ],
        [
          {
            footer: {
              ...next.footer,
              rows: [
                {
                  ...next.footer.rows[0]!,
                  cells: [
                    {
                      phoneHidden: false,
                      items: [
                        {
                          kind: 'button',
                          button: { label: { ar: 'x' }, href: 'javascript:alert(1)' },
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          },
          'footer.rows.0.cells.0.items.0.button.href',
        ],
        [
          {
            header: { ...next.header, button: { label: { ar: 'x' }, href: 'javascript:alert(1)' } },
          },
          'header.button.href',
        ],
      ] as const)
        expect(errors(await put({ ...next, ...change }).expect(400))[0]).toMatchObject({ field });

      // A place, pictures and licences; a file only the footer shows is not deleted.
      const withItems = (list: object[]) => ({
        ...next,
        logoId: null,
        iconId: null,
        footer: {
          ...next.footer,
          rows: [
            { ...next.footer.rows[0]!, layout: '1', cells: [{ phoneHidden: false, items: list }] },
          ],
        },
      });
      await put(withItems(items)).expect(200);
      expect((await site('en')).look.footer).toMatchObject({
        rows: [
          {
            cells: [
              {
                items: [
                  { licences: [{ name: 'السجل التجاري', media: { id: logoId }, href: null }] },
                  { size: 'small', images: [{ media: { id: logoId }, href: '/en/contact' }] },
                  {
                    map: {
                      url: 'https://www.google.com/maps/@24.71,46.67,15z',
                      embed: 'https://www.google.com/maps?q=24.71%2C46.67&z=15&output=embed&hl=en',
                    },
                  },
                ],
              },
            ],
          },
        ],
      });
      await http().delete(`/api/v1/cms/media/${logoId}`).set(bearer(admin)).expect(409);
      const elsewhere = [{ kind: 'map', map: { url: 'https://example.com/maps', show: true } }];
      expect(errors(await put(withItems(elsewhere)).expect(400))[0]).toMatchObject({
        field: 'footer.rows.0.cells.0.items.0.map.url',
      });
      await put(next).expect(200);

      // Saving the site's details leaves the logo.
      await http()
        .put('/api/v1/cms/settings')
        .set(bearer(admin))
        .send({ name: { ar: 'رواسي', en: 'Rawasi' } })
        .expect(200);
      expect((await site('ar')).logo.id).toBe(logoId);
    });

    it('says the site’s own words as the staff changed them, in each language', async () => {
      const patch = (words: object[]) =>
        http().patch('/api/v1/cms/words').set(bearer(admin)).send({ words });
      await http().get('/api/v1/cms/words').expect(401);
      await http()
        .patch('/api/v1/cms/words')
        .set(bearer(viewer))
        .send({ words: [{ key: 'nav.more' }] })
        .expect(403);
      const more = { key: 'nav.more', ar: 'أكثر', en: null };
      expect(
        (await patch([more, { key: 'blog.readMore', en: 'Read it' }]).expect(200)).body,
      ).toEqual([{ key: 'blog.readMore', ar: null, en: 'Read it' }, more]);
      expect(errors(await patch([{ key: '<b>', ar: 'x' }]).expect(400))[0]!.field).toBe(
        'words.0.key',
      );
      await patch([]).expect(400);
      const site = async (locale: string) =>
        ((await http().get(`/api/v1/site?locale=${locale}`).expect(200)).body as { words: object })
          .words;
      expect(await site('ar')).toEqual({ 'nav.more': 'أكثر' });
      expect(await site('en')).toEqual({ 'blog.readMore': 'Read it' });
      const back = [
        { key: 'nav.more', ar: ' ' },
        { key: 'blog.readMore', en: null },
      ];
      expect((await patch(back).expect(200)).body).toEqual([]);
    });

    it('keeps what measures the visitors, only codes in it, and how they are asked', async () => {
      const get = () => http().get('/api/v1/cms/tracking').set(bearer(admin)).expect(200);
      const put = (body: object) =>
        http().put('/api/v1/cms/tracking').set(bearer(admin)).send(body);
      await http().get('/api/v1/cms/tracking').expect(401);
      await http().put('/api/v1/cms/tracking').set(bearer(viewer)).send({}).expect(403);
      expect((await get()).body).toEqual({
        codes: {},
        consent: { mode: 'ask', text: null, link: null },
        links: [],
      });
      const privacy = await page({ title: 'سياسة الخصوصية', slug: 'privacy' });
      const twin = { title: 'Privacy', slug: 'privacy', locale: 'en', translationOfId: privacy.id };
      await page(twin);
      const tracking = {
        // A whole snippet, as the platform gives it.
        codes: { ga4: 'G-AB12CD34', metaPixel: `fbq('init', '123456789012345');` },
        consent: { mode: 'ask', text: { ar: 'نقيس زياراتك إن وافقت.' }, link: '/privacy' },
      };
      expect((await put(tracking).expect(200)).body).toMatchObject({
        codes: { ga4: 'G-AB12CD34', metaPixel: '123456789012345' },
        links: [{ path: '/privacy', title: 'سياسة الخصوصية', state: 'open' }],
      });
      const bad = { codes: { ga4: "G-1');alert(1)//" }, consent: { mode: 'later' } };
      expect(errors(await put(bad).expect(400)).map((e) => e.field)).toEqual(
        expect.arrayContaining(['codes.ga4', 'consent.mode']),
      );
      const unsafe = { ...tracking.consent, link: 'javascript:alert(1)' };
      expect(errors(await put({ ...tracking, consent: unsafe }).expect(400))[0]!.field).toBe(
        'consent.link',
      );

      // The visitor's language: the site's own words where none were written, the page translated.
      const site = async (locale: string) =>
        (
          (await http().get(`/api/v1/site?locale=${locale}`).expect(200)).body as {
            tracking: object;
          }
        ).tracking;
      expect(await site('ar')).toEqual({
        codes: { ga4: 'G-AB12CD34', metaPixel: '123456789012345' },
        consent: { mode: 'ask', text: 'نقيس زياراتك إن وافقت.', link: '/privacy' },
      });
      expect(await site('en')).toMatchObject({ consent: { text: null, link: '/en/privacy' } });
      const leads = await http()
        .get('/api/v1/cms/links/sources?path=/privacy')
        .set(bearer(viewer))
        .expect(200);
      expect((leads.body as { data: object[] }).data).toMatchObject([{ kind: 'consent' }]);
    });

    it('keeps the search settings, only codes in them, and scores what is published', async () => {
      const seo = {
        titlePattern: '{title} — {site}',
        organizationType: 'Restaurant',
        hideSite: false,
        blockAi: true,
        verification: {
          google: '<meta name="google-site-verification" content="abc_DEF-123456" />',
        },
        indexNow: true,
        business: {
          hours: [{ days: ['Sa', 'Su'], opens: '07:00', closes: '01:00' }],
          geo: { lat: 24.7136, lng: 46.6753 },
          priceRange: '$$',
          city: 'الرياض',
        },
      };
      // The key search engines check announcements by: made once, the same after a save.
      const key = (await http().get('/api/v1/site/indexnow').expect(200)).body as { key: string };
      expect(key.key).toMatch(/^[a-f0-9]{32}$/);
      const put = (body: object) => http().put('/api/v1/cms/seo').set(bearer(admin)).send(body);
      expect((await put(seo).expect(200)).body).toMatchObject({
        verification: { google: 'abc_DEF-123456' },
      });
      const bad = await put({ ...seo, verification: { bing: 'not a code' } }).expect(400);
      expect(errors(bad)[0]!.field).toBe('verification.bing');
      await put({ ...seo, titlePattern: 'no place' }).expect(400);
      expect((await http().get('/api/v1/site').expect(200)).body).toMatchObject({
        seo: { blockAi: true, business: { city: 'الرياض' } },
      });
      expect((await http().get('/api/v1/site/indexnow').expect(200)).body).toEqual(key);
      expect(
        JSON.stringify((await http().get('/api/v1/cms/seo').set(bearer(admin)).expect(200)).body),
      ).not.toContain(key.key);
      const wrongHours = await put({
        ...seo,
        business: { ...seo.business, hours: [{ days: ['Xx'], opens: '25:00', closes: '01:00' }] },
      }).expect(400);
      expect(errors(wrongHours).map((e) => e.field)).toEqual(
        expect.arrayContaining(['business.hours.0.days', 'business.hours.0.opens']),
      );
      await put({ ...seo, indexNow: false }).expect(200);
      await http().get('/api/v1/site/indexnow').expect(404);

      const created = await page({ title: 'مخفية عن البحث', slug: 'hidden-page', noindex: true });
      expect((await http().get('/api/v1/site/pages/hidden-page').expect(200)).body).toMatchObject({
        noindex: true,
      });
      const listed = (await http().get('/api/v1/site/sitemap').expect(200)).body as {
        slug: string;
        images: string[];
      }[];
      expect(listed.map((e) => e.slug)).toContain('story');
      // Its pictures, for image search: the film by its still, a picture itself; each once
      // (here the phone's picture is the film's still).
      expect(listed.find((e) => e.slug === 'story')!.images).toEqual([
        expect.stringMatching(/\/site\/media\/cms\/.+\.png$/) as string,
      ]);
      expect(listed.map((e) => e.slug)).not.toContain('hidden-page');

      const health = (
        await http().get('/api/v1/cms/seo/health?locale=ar').set(bearer(viewer)).expect(200)
      ).body as {
        total: number;
        weak: number;
        data: { id: string; score: number; problems: { code: string }[] }[];
      };
      expect(health.total).toBeGreaterThanOrEqual(2);
      const scores = health.data.map((d) => d.score);
      expect(scores).toEqual([...scores].sort((a, b) => a - b));
      expect(health.data.find((d) => d.id === created.id)!.problems.map((p) => p.code)).toEqual(
        expect.arrayContaining(['HIDDEN', 'TITLE_SHORT', 'DESCRIPTION_MISSING']),
      );
    });
  });
});
