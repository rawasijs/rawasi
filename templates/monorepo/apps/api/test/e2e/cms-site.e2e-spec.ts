import type { INestApplication } from '@nestjs/common';
import { PrismaClient } from '../../src/generated/prisma';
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
    const list = (await http().get('/api/v1/cms/redirects').set(bearer(viewer)).expect(200))
      .body as { meta: { total: number } };
    expect(list.meta.total).toBe(2);
    await http().delete(`/api/v1/cms/redirects/${r.id}`).set(bearer(viewer)).expect(403);
    await http().delete(`/api/v1/cms/redirects/${r.id}`).set(bearer(admin)).expect(204);
  });

  it('takes messages from the contact form, emails them to the site’s address', async () => {
    const send = (body: Record<string, unknown>) => http().post('/api/v1/site/messages').send(body);
    await send({
      name: 'سارة',
      email: 'sara@example.com',
      subject: 'استفسار',
      body: 'أود معرفة الأسعار.',
    }).expect(202);
    // A robot filled the hidden field: answered the same, kept by no one.
    await send({
      name: 'Bot',
      email: 'bot@example.com',
      body: 'Buy now!!!',
      website: 'http://spam.example',
    }).expect(202);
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
    expect(inbox.data[0]!.mobile).toBe('+966551234567');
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
});
