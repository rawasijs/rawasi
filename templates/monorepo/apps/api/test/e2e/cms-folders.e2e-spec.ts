import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '../../src/generated/prisma';
import { bearer, createTestApp, resetDatabase, tokenFor, type ErrorBody } from './harness';

interface Page {
  id: string;
  slug: string;
  folder: string | null;
  path: string;
  url: string;
  version: number;
  isHome: boolean;
}
interface Address {
  slug: string;
  path: string;
  alternates: { locale: string; path: string }[];
}
interface Paged<T> {
  data: T[];
}

/** Pages under another address (`/services/<slug>`): the one address of each, wherever it is said. */
describe('cms pages in folders', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  let admin: string;
  let web: Page;
  const http = () => request(app.getHttpServer());
  const get = async <T>(path: string, status = 200) =>
    (await http().get(`/api/v1/${path}`).set(bearer(admin)).expect(status)).body as T;
  const send = async <T>(
    method: 'post' | 'put' | 'patch',
    path: string,
    body: object = {},
    status = 200,
  ) =>
    (await http()[method](`/api/v1/${path}`).set(bearer(admin)).send(body).expect(status))
      .body as T;
  const page = async (body: object) => {
    const { id } = await send<Page>('post', 'cms/pages', body, 201);
    return send<Page>('post', `cms/pages/${id}/publish`);
  };

  beforeAll(async () => {
    await resetDatabase(prisma);
    app = await createTestApp();
    admin = await tokenFor(app, prisma, 'admin@example.com');
    web = await page({ title: 'المواقع', slug: 'web', folder: 'services' });
    await page({
      ...{ title: 'Websites', slug: 'websites', folder: 'services', locale: 'en' },
      translationOfId: web.id,
    });
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('gives each its path, in the admin and on the site', async () => {
    expect(web).toMatchObject({ folder: 'services', path: '/services/web' });
    expect(web.url).toMatch(/\/services\/web$/);
    expect(await get<Address>('site/pages/web')).toMatchObject({
      path: '/services/web',
      alternates: [{ locale: 'en', path: '/en/services/websites' }],
    });
    const map = await get<Address[]>('site/sitemap');
    expect(map.find((e) => e.slug === 'websites')).toMatchObject({
      path: '/en/services/websites',
      alternates: [{ locale: 'ar', path: '/services/web' }],
    });
    // By name, for what lists the site's pages.
    expect(await get('site/pages?locale=ar')).toEqual([
      expect.objectContaining({ title: 'المواقع', folder: 'services', path: '/services/web' }),
    ]);
    const found = await get<Paged<Address>>(`site/search?q=${encodeURIComponent('المواقع')}`);
    expect(found.data.map((h) => h.path)).toEqual(['/services/web']);
    const picked = await get<Paged<{ path: string }>>('cms/links?locale=ar&search=web');
    expect(picked.data.map((t) => t.path)).toEqual(['/services/web']);
    const listed = await get<Paged<Page>>('cms/pages?search=services');
    expect(listed.data).toHaveLength(2);
    const looked = await get<Paged<Page>>('cms/pages/lookup?search=web');
    expect(looked.data.map((p) => p.path)).toContain('/services/web');
    const health = await get<Paged<{ path: string }>>('cms/seo/health');
    expect(health.data.map((e) => e.path)).toEqual(
      expect.arrayContaining(['/services/web', '/en/services/websites']),
    );
  });

  it('refuses a folder that is not an address, or is one of the site’s own', async () => {
    for (const folder of ['Our Work', 'a/b', 'blog', 'en']) {
      const refused = await send<ErrorBody>(
        ...(['post', 'cms/pages', { title: 'x', folder }, 400] as const),
      );
      expect(refused.errors[0]).toMatchObject({ code: 'CMS_SLUG_INVALID', field: 'folder' });
    }
  });

  it('is still led to by links to the folder it left', async () => {
    const body = (href: string) => [{ type: 'button', label: 'المواقع', href }];
    const first = await page({ title: 'أول', slug: 'first', blocks: body('/services/web') });
    const items = [{ label: 'المواقع', href: '/services/web' }];
    await send('put', 'cms/menus/header/ar', { items });
    await send('post', 'cms/redirects', { fromPath: '/sites', toPath: '/services/web' }, 201);

    const moved = await send<Page>('patch', `cms/pages/${web.id}`, {
      ...{ version: web.version, folder: 'work', slug: 'sites' },
    });
    expect(moved).toMatchObject({ folder: 'work', path: '/work/sites' });
    await page({ title: 'ثانٍ', slug: 'second', blocks: body('/work/sites') });

    // The old address says where the page is now.
    const old = await get<ErrorBody>('site/pages/web', 404);
    expect(old.errors[0]).toMatchObject({
      code: 'CMS_MOVED',
      meta: { slug: 'sites', path: '/work/sites' },
    });
    const { data } = await get<Paged<{ kind: string; id: string | null }>>(
      'cms/links/sources?path=/work/sites',
    );
    expect(data.map((s) => s.kind).sort()).toEqual(['menu', 'page', 'page', 'redirect']);
    expect(data.map((s) => s.id)).toContain(first.id);
    const broken = await get<Paged<object>>('cms/links/broken');
    expect(broken.data).toEqual([]);
    const target = await get<{ state: string }>('cms/links/target?path=/services/web');
    expect(target).toMatchObject({ id: web.id, state: 'open' });

    // Out of any folder.
    const out = await send<Page>('patch', `cms/pages/${web.id}`, {
      ...{ version: moved.version, folder: '' },
    });
    expect(out).toMatchObject({ folder: null, path: '/sites' });
  });

  it('keeps a copy in the folder, and shows the home page at the root', async () => {
    const team = await page({ title: 'الفريق', slug: 'team', folder: 'about' });
    const copy = await send<Page>('post', `cms/pages/${team.id}/duplicate`, {}, 201);
    expect(copy.folder).toBe('about');
    await send('post', `cms/pages/${team.id}/home`);
    expect(await get<object>('site/pages/team')).toMatchObject({ path: '/', isHome: true });
    const names = await get<Page[]>('site/pages?locale=ar');
    expect(names.map((p) => p.slug)).not.toContain('team');
  });
});
