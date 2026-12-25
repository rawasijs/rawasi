import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '../../src/generated/prisma';
import {
  addPerson,
  bearer,
  createTestApp,
  resetDatabase,
  tokenFor,
  type ErrorBody,
} from './harness';

type Entry = {
  id: string;
  title: string;
  slug: string;
  version: number;
  status: string;
  frame: string;
  isHome: boolean;
  links: Target[];
};
type Target = { path: string; kind: string; title: string | null; state: string };
type Source = { kind: string; title: string | null; place: string | null; id: string | null };
type Paged<T> = { data: T[]; meta: { total: number; limit: number } };

/** How the site's parts are linked, what the staff open and close of it, and what it still lacks. */
describe('cms links, options and checklist', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  let admin: string;
  let viewer: string;
  let menus: string;
  let nobody: string;
  let services: Entry;
  const http = () => request(app.getHttpServer());
  const errors = (res: { body: unknown }) => (res.body as ErrorBody).errors;
  const get = async <T>(path: string, token = admin, status = 200) =>
    (await http().get(`/api/v1/${path}`).set(bearer(token)).expect(status)).body as T;
  const send = async <T>(
    method: 'post' | 'put' | 'patch',
    path: string,
    body: object = {},
    status = 200,
  ) =>
    (await http()[method](`/api/v1/${path}`).set(bearer(admin)).send(body).expect(status))
      .body as T;
  const publish = (kind: 'pages' | 'posts', id: string) =>
    send<Entry>('post', `cms/${kind}/${id}/publish`);
  const page = async (body: object, live = true) => {
    const created = await send<Entry>('post', 'cms/pages', body, 201);
    return live ? publish('pages', created.id) : created;
  };
  const target = (path: string) => get<Target>(`cms/links/target?path=${encodeURIComponent(path)}`);
  const sources = (path: string) =>
    get<Paged<Source>>(`cms/links/sources?path=${encodeURIComponent(path)}`);
  const options = (over: { blog?: boolean; closed?: boolean } = {}) => ({
    pages: [
      {
        key: 'blog',
        enabled: over.blog ?? true,
        title: { ar: 'أخبارنا', en: 'News' },
        intro: null,
      },
    ],
    buttons: { whatsapp: { enabled: true, label: { ar: 'راسلنا' }, message: null } },
    closed: { enabled: over.closed ?? false, title: null, text: null },
  });

  beforeAll(async () => {
    await resetDatabase(prisma);
    app = await createTestApp();
    admin = await tokenFor(app, prisma, 'admin@example.com');
    viewer = await tokenFor(app, prisma, 'viewer@example.com');
    const staff = async (name: string, permissions: string[]) => {
      const role = await prisma.role.create({ data: { name, permissions } });
      await addPerson(prisma, `${name}@example.com`, { staffRoleId: role.id });
      return tokenFor(app, prisma, `${name}@example.com`);
    };
    menus = await staff('menus', ['cms-menus:view']);
    nobody = await staff('nobody', []);

    services = await page({ title: 'خدماتنا' });
    await page({ title: 'صفحة لم تُنشر' }, false);
    const gone = await page({ title: 'صفحة مؤرشفة' });
    await send('post', `cms/pages/${gone.id}/archive`);
    const post = await send<Entry>('post', 'cms/posts', { title: 'أول مقالة' }, 201);
    await publish('posts', post.id);
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('offers what there is to link to: the site’s own pages first, then the CMS’s', async () => {
    await http().get('/api/v1/cms/links').expect(401);
    await get('cms/links', nobody, 403);
    // Whoever edits only the menus picks from it too.
    const all = await get<Paged<Target>>('cms/links', menus);
    expect(all.meta).toMatchObject({ limit: 15, total: 7 });
    expect(all.data.map((t) => [t.path, t.title, t.state])).toEqual([
      ['/', 'الرئيسية', 'open'],
      ['/blog', 'المدونة', 'open'],
      ['/contact', 'تواصل معنا', 'open'],
      ['/search', 'البحث', 'open'],
      ['/خدماتنا', 'خدماتنا', 'open'],
      ['/صفحة-لم-تُنشر'.normalize('NFC').replace('ُ', ''), 'صفحة لم تُنشر', 'draft'],
      ['/blog/أول-مقالة', 'أول مقالة', 'open'],
    ]);
    const second = await get<Paged<Target>>('cms/links?limit=5&page=2');
    expect(second.data.map((t) => t.title)).toEqual(['صفحة لم تُنشر', 'أول مقالة']);
    const found = await get<Paged<Target>>(`cms/links?search=${encodeURIComponent('مقاله')}`);
    expect(found.data.map((t) => t.kind)).toEqual(['post']);
    const english = await get<Paged<Target>>('cms/links?locale=en');
    expect(english.data.map((t) => t.path)).toEqual([
      '/en',
      '/en/blog',
      '/en/contact',
      '/en/search',
    ]);
  });

  it('says what an address opens, whichever way it is written', async () => {
    await http().get('/api/v1/cms/links/target?path=/').expect(401);
    expect(await target(`/${encodeURIComponent('خدماتنا')}/?from=ad#prices`)).toMatchObject({
      ...{ path: '/خدماتنا', kind: 'page', title: 'خدماتنا', state: 'open', id: services.id },
    });
    expect(await target('/nothing-here')).toMatchObject({ title: null, state: 'missing' });
    expect(await target('/whatsapp')).toMatchObject({ kind: 'contact', state: 'missing' });
    await prisma.cmsRedirect.create({ data: { fromPath: '/old-offer', toPath: '/خدماتنا' } });
    expect(await target('/old-offer')).toMatchObject({ state: 'open' });
    for (const path of ['https://example.com/x', 'x', ''])
      expect(
        errors(
          await http()
            .get(`/api/v1/cms/links/target?path=${encodeURIComponent(path)}`)
            .set(bearer(admin))
            .expect(400),
        )[0]!.field,
      ).toBe('path');
  });

  it('finds what leads to a page, by any address it had', async () => {
    const blocks = [
      { type: 'paragraph', text: 'اقرأ عن [خدماتنا](/خدماتنا) قبل أن تطلب.' },
      { type: 'button', label: 'مكان', href: 'https://maps.google.com' },
    ];
    const about = await page({ title: 'من نحن', blocks });
    expect(about.links.map((l) => [l.path, l.title, l.state])).toEqual([
      ['/خدماتنا', 'خدماتنا', 'open'],
    ]);
    await send('put', 'cms/menus/header/ar', {
      items: [
        { label: 'من نحن', href: `/${about.slug}` },
        { label: 'المزيد', href: '/blog', children: [{ label: 'الخدمات', href: '/خدماتنا' }] },
      ],
    });
    // The page moves: links to the address it had still count.
    const moved = await send<Entry>('patch', `cms/pages/${services.id}`, {
      version: services.version,
      slug: 'services',
    });
    services = moved;
    const found = await sources('/services');
    expect(found.data.map((s) => [s.kind, s.title, s.place])).toEqual([
      ['menu', 'الخدمات', 'header'],
      ['redirect', '/old-offer', null],
      ['page', 'من نحن', null],
    ]);
    expect(found.meta.total).toBe(3);
    expect(await target('/خدماتنا')).toMatchObject({ title: 'خدماتنا', state: 'open' });
    expect((await sources('/nothing-here')).data).toEqual([]);
    await get('cms/links/sources?path=x', admin, 400);
    await get('cms/links/sources?path=/', nobody, 403);
  });

  it('lists the links visitors meet that open nothing, and where they are', async () => {
    await page({
      title: 'العروض',
      blocks: [{ type: 'paragraph', text: '[الشروط](/terms) و[الخدمات](/services)' }],
    });
    // A draft's links are nobody's to meet yet.
    await page({ title: 'لاحقًا', blocks: [{ type: 'button', label: 'x', href: '/later' }] }, false);
    await send('put', 'cms/menus/footer/ar', { items: [{ label: 'الشروط', href: '/terms' }] });
    const broken = await get<Paged<{ target: Target; sources: Source[]; sourcesCount: number }>>(
      'cms/links/broken',
      viewer,
    );
    expect(broken.data).toHaveLength(1);
    expect(broken.data[0]).toMatchObject({
      target: { path: '/terms', state: 'missing' },
      sources: [
        { kind: 'menu', title: 'الشروط', place: 'footer' },
        { kind: 'page', title: 'العروض' },
      ],
      sourcesCount: 2,
    });
    await http().get('/api/v1/cms/links/broken').expect(401);
    await get('cms/links/broken', nobody, 403);
  });

  it('gives the menus and the redirects what their links open', async () => {
    const all = await get<{ key: string; locale: string; links: Target[] }[]>('cms/menus');
    expect(all.find((m) => m.key === 'footer' && m.locale === 'ar')!.links).toMatchObject([
      { path: '/terms', state: 'missing' },
    ]);
    const { data } = await get<Paged<{ fromPath: string; target: Target | null }>>('cms/redirects');
    expect(data).toMatchObject([
      { fromPath: '/old-offer', target: { title: 'خدماتنا', state: 'open' } },
    ]);
    await send('post', 'cms/redirects', { fromPath: '/out', toPath: 'https://example.com' }, 201);
    const out = await get<Paged<{ target: Target | null }>>('cms/redirects?search=out');
    expect(out.data[0]!.target).toBeNull();
  });

  it('keeps the site’s options, and closes the blog with all it holds', async () => {
    await http().get('/api/v1/cms/options').expect(401);
    await http().put('/api/v1/cms/options').set(bearer(viewer)).send(options()).expect(403);
    const usual = await get<{ pages: { key: string; enabled: boolean }[] }>('cms/options', viewer);
    expect(usual.pages.map((p) => [p.key, p.enabled])).toEqual([
      ['blog', true],
      ['contact', true],
      ['search', true],
    ]);
    const wrong = options();
    await send(
      'put',
      'cms/options',
      { ...wrong, pages: [{ ...wrong.pages[0], key: 'shop' }] },
      400,
    );
    await send('put', 'cms/options', { ...wrong, buttons: undefined }, 400);
    await send('put', 'cms/options', options({ blog: false, closed: true }));

    type Site = {
      options: {
        pages: { key: string; enabled: boolean; title: string | null }[];
        whatsapp: { label: string | null };
        closed: { enabled: boolean };
      };
    };
    const site = await get<Site>('site?locale=en');
    expect(site.options.pages[0]).toEqual({
      ...{ key: 'blog', enabled: false, title: 'News', intro: null },
    });
    // Only Arabic words were written: the site has its own in English.
    expect(site.options.whatsapp.label).toBeNull();
    expect(site.options.closed.enabled).toBe(true);

    const slug = encodeURIComponent('أول-مقالة');
    await http().get(`/api/v1/site/posts/${slug}`).expect(404);
    expect((await get<Paged<unknown>>('site/posts')).meta.total).toBe(0);
    expect(await get('site/categories')).toEqual([]);
    expect(await get('site/feed')).toEqual([]);
    const map = await get<{ kind: string }[]>('site/sitemap');
    expect(map.length).toBeGreaterThan(0);
    expect(map.every((e) => e.kind === 'page')).toBe(true);
    const word = encodeURIComponent('أول');
    expect((await get<Paged<unknown>>(`site/search?q=${word}`)).meta.total).toBe(0);
    expect(await target('/blog')).toMatchObject({ title: 'أخبارنا', state: 'closed' });
    expect(await target('/blog/أول-مقالة')).toMatchObject({ state: 'closed' });

    await send('put', 'cms/options', options());
    await http().get(`/api/v1/site/posts/${slug}`).expect(200);
    expect((await get<Paged<unknown>>(`site/search?q=${word}`)).meta.total).toBe(1);
  });

  it('copies a page, and makes one the home', async () => {
    await http().post(`/api/v1/cms/pages/${services.id}/duplicate`).expect(401);
    await http().post(`/api/v1/cms/pages/${services.id}/duplicate`).set(bearer(viewer)).expect(403);
    const copy = await send<Entry>('post', `cms/pages/${services.id}/duplicate`, {}, 201);
    expect(copy).toMatchObject({
      ...{ title: 'خدماتنا (نسخة)', slug: 'خدماتنا-نسخة', status: 'draft', version: 1 },
    });
    const missing = '00000000-0000-4000-8000-000000000000';
    await send('post', `cms/pages/${missing}/duplicate`, {}, 404);

    const home = `cms/pages/${services.id}/home`;
    await http().post(`/api/v1/${home}`).expect(401);
    await http().post(`/api/v1/${home}`).set(bearer(viewer)).expect(403);
    expect(await send<Entry>('post', home)).toMatchObject({ isHome: true });
    await send('post', `cms/pages/${missing}/home`, {}, 404);
    expect(await get('site/home')).toMatchObject({ page: { title: 'خدماتنا' } });
    // Linked to as the site's root from now on, and no longer offered at its own address.
    const offered = await get<Paged<Target>>('cms/links');
    expect(offered.data.map((t) => t.title)).not.toContain('خدماتنا');
    expect((await sources('/services')).data[0]).toMatchObject({ kind: 'home' });

    const english = await page({ title: 'Services', locale: 'en' });
    const refused = await http()
      .post(`/api/v1/cms/pages/${english.id}/home`)
      .set(bearer(admin))
      .expect(400);
    expect(errors(refused)[0]!.code).toBe('CMS_HOME_NOT_ARABIC');
    await send('patch', `cms/pages/${english.id}`, { version: 1, translationOfId: services.id });
    expect(await send<Entry>('post', `cms/pages/${english.id}/home`)).toMatchObject({
      isHome: true,
    });
    expect(await get('site/home?locale=en')).toMatchObject({ page: { title: 'Services' } });
  });

  it('keeps what stands around a page, through its versions', async () => {
    const offer = await page({ title: 'عرض الشتاء', frame: 'minimal' });
    expect(offer.frame).toBe('minimal');
    const shown = () => get<Entry>(`site/pages/${encodeURIComponent('عرض-الشتاء')}`);
    expect((await shown()).frame).toBe('minimal');
    const path = `cms/pages/${offer.id}`;
    await send('patch', path, { version: offer.version, frame: 'bare' }, 400);
    const bare = await send<Entry>('patch', path, { version: offer.version, frame: 'none' });
    expect((await shown()).frame).toBe('none');
    const { data } = await get<Paged<{ id: string }>>(`${path}/revisions`);
    const restored = await send<Entry>('post', `${path}/revisions/${data[0]!.id}/restore`, {
      version: bare.version,
    });
    expect(restored.frame).toBe('minimal');
  });

  it('counts what the site still lacks', async () => {
    await http().get('/api/v1/cms/checklist').expect(401);
    await get('cms/checklist', menus, 403);
    const left = async () => {
      const { items } = await get<{ items: { key: string; left: number }[] }>('cms/checklist');
      return Object.fromEntries(items.map((i) => [i.key, i.left]));
    };
    const before = await left();
    expect(before).toMatchObject({ logo: 1, contact: 1, whatsapp: 1, home: 0, menu: 0, links: 1 });
    expect(before.english).toBeGreaterThan(0);
    await send('put', 'cms/settings', {
      ...{ name: { ar: 'رواسي' }, homePageId: services.id },
      ...{ email: 'info@example.com', phone: '0551234567', whatsapp: '0551234567' },
    });
    expect(await left()).toMatchObject({ contact: 0, whatsapp: 0, home: 0 });
    expect(await target('/whatsapp')).toMatchObject({ kind: 'contact', state: 'open' });
  });

  it('gives visitors only links that open, a shared one in their own language', async () => {
    const later = await page({ title: 'قريبًا', blocks: [] }, false);
    await send('put', 'cms/menus/header/ar', {
      items: [
        { label: 'قريبًا', href: `/${later.slug}`, children: [{ label: 'مدونة', href: '/blog' }] },
        { label: 'قريبًا أيضًا', href: `/${later.slug}` },
        { label: 'خدماتنا', href: '/services' },
        // The CMS does not know it: the site may have a page of its own there.
        { label: 'الأسعار', href: '/pricing' },
      ],
    });
    const {
      links: _,
      logo: _logo,
      darkLogo: _dark,
      icon: _icon,
      ...look
    } = await get<Record<string, unknown> & { header: Record<string, unknown> }>('cms/look');
    const button = (href: string) => ({ label: { ar: 'اطلب', en: 'Order' }, href });
    const wear = (href: string) =>
      send('put', 'cms/look', { ...look, header: { ...look.header, button: button(href) } });
    await wear('/services?from=bar');

    type Site = {
      menus: { header: { href: string; children?: unknown[] }[] };
      look: { header: { button: { href: string } | null } };
    };
    const arabic = await get<Site>('site');
    expect(arabic.menus.header).toEqual([
      { label: 'قريبًا', href: '', children: [{ label: 'مدونة', href: '/blog' }] },
      { label: 'خدماتنا', href: '/services' },
      { label: 'الأسعار', href: '/pricing' },
    ]);
    expect(arabic.look.header.button?.href).toBe('/services?from=bar');
    expect((await get<Site>('site?locale=en')).look.header.button).toEqual({
      ...{ label: 'Order', href: '/en/services?from=bar' },
    });
    await wear(`/${later.slug}`);
    expect((await get<Site>('site')).look.header.button).toBeNull();
  });
});
