import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '../../src/generated/prisma';
import {
  addPerson,
  bearer,
  createTestApp,
  pngOf,
  resetDatabase,
  tokenFor,
  type ErrorBody,
} from './harness';

type Block = { type: string; section?: string; data?: Record<string, unknown>; style?: object };
type Shared = {
  id: string;
  version: number;
  section: string;
  block: Block;
  uses: { kind: string; title: string }[];
};
type Page = { id: string; version: number; blocks: Block[]; media: { id: string }[] };
type Paged<T> = { data: T[]; meta: { total: number } };

/** Sections kept once: shown on every page that names them, and counted wherever the site looks. */
describe('cms shared sections', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  let admin: string;
  let writer: string;
  let shared: Shared;
  let picture: string;
  const pages: Page[] = [];
  const http = () => request(app.getHttpServer());
  const errors = (res: { body: unknown }) => (res.body as ErrorBody).errors;
  const get = async <T>(path: string, token = admin, status = 200) =>
    (await http().get(`/api/v1/${path}`).set(bearer(token)).expect(status)).body as T;
  const send = async <T>(
    method: 'post' | 'put' | 'patch',
    path: string,
    body: object = {},
    status = 200,
    token = admin,
  ) =>
    (await http()[method](`/api/v1/${path}`).set(bearer(token)).send(body).expect(status))
      .body as T;
  const action = (title: string): Block => ({
    type: 'section',
    section: 'action',
    data: {
      ...{ title, button: 'اعرف أكثر', href: '/nothing-there' },
      media: { id: picture, x: 50, y: 50 },
    },
    style: { ground: 'dark' },
  });
  const naming = (id: string, style: object = {}): Block => ({
    ...{ type: 'section', section: 'shared', data: { section: id }, style },
  });

  beforeAll(async () => {
    await resetDatabase(prisma);
    app = await createTestApp();
    admin = await tokenFor(app, prisma, 'admin@example.com');
    const role = await prisma.role.create({
      data: { name: 'writer', permissions: ['cms-pages:view', 'cms-pages:update'] },
    });
    await addPerson(prisma, 'writer@example.com', { staffRoleId: role.id });
    writer = await tokenFor(app, prisma, 'writer@example.com');
    const uploaded = await http()
      .post('/api/v1/cms/media')
      .set(bearer(admin))
      .attach('file', pngOf(20, 20), 'call.png')
      .expect(201);
    picture = (uploaded.body as { id: string }).id;
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('are kept by those allowed, seen and picked by whoever writes a page', async () => {
    await http().get('/api/v1/cms/shared-sections').expect(401);
    const body = { name: 'دعوة للتواصل', block: action('نحن بانتظارك') };
    await send('post', 'cms/shared-sections', body, 403, writer);
    shared = await send<Shared>('post', 'cms/shared-sections', body, 201);
    expect(shared).toMatchObject({ section: 'action', version: 1, uses: [] });
    await get('cms/shared-sections', writer, 403);
    const picks = await get<Paged<Shared>>('cms/shared-sections/lookup?locale=ar', writer);
    expect(picks.data.map((s) => s.id)).toEqual([shared.id]);
    expect((await get<Paged<Shared>>('cms/shared-sections/lookup?locale=en')).data).toEqual([]);
    expect((await get<Shared>(`cms/shared-sections/${shared.id}`, writer)).id).toBe(shared.id);
    const found = await get<Paged<Shared>>(
      `cms/shared-sections?search=${encodeURIComponent('دعوه')}`,
    );
    expect(found.meta.total).toBe(1);
    // One that stands for another, or is not whole.
    const nested = { name: 'x', block: naming(shared.id) };
    await send('post', 'cms/shared-sections', nested, 400);
    await send('post', 'cms/shared-sections', { name: 'x', block: { type: 'section' } }, 400);
    await send('post', 'cms/shared-sections', { name: 'x', block: null }, 400);
  });

  it('are on every page that names them, as they are now', async () => {
    for (const title of ['الرئيسية', 'خدماتنا']) {
      const made = await send<Page>(
        'post',
        'cms/pages',
        {
          ...{ title, slug: `p${pages.length}` },
          blocks: [{ type: 'paragraph', text: 'أهلًا' }, naming(shared.id, { anchor: 'call' })],
        },
        201,
      );
      pages.push(await send<Page>('post', `cms/pages/${made.id}/publish`));
    }
    const shown = await get<Page>('site/pages/p0');
    expect(shown.blocks[1]).toMatchObject({
      ...{ section: 'action', data: { title: 'نحن بانتظارك' } },
      style: { ground: 'dark', anchor: 'call' },
    });
    expect(shown.media.map((m) => m.id)).toEqual([picture]);

    const stale = await http()
      .patch(`/api/v1/cms/shared-sections/${shared.id}`)
      .set(bearer(admin))
      .send({ block: action('x'), version: 9 })
      .expect(409);
    expect(errors(stale)[0]).toMatchObject({ code: 'CMS_EDIT_CONFLICT' });
    shared = await send<Shared>('patch', `cms/shared-sections/${shared.id}`, {
      ...{ block: action('كلّمنا اليوم'), version: 1 },
    });
    for (const slug of ['p0', 'p1'])
      expect((await get<Page>(`site/pages/${slug}`)).blocks[1]!.data!.title).toBe('كلّمنا اليوم');
  });

  it('count as a page does: their links, their files, what shows them', async () => {
    expect(shared.uses.map((u) => u.title).sort()).toEqual(['الرئيسية', 'خدماتنا'].sort());
    const from = { kind: 'shared', title: 'دعوة للتواصل', id: shared.id };
    const sources = await get<Paged<object>>('cms/links/sources?path=/nothing-there');
    expect(sources).toMatchObject({ data: [from], meta: { total: 1 } });
    const broken = await get<Paged<{ sources: object[] }>>('cms/links/broken');
    expect(broken.data).toHaveLength(1);
    expect(broken.data[0]).toMatchObject({ target: { path: '/nothing-there' }, sources: [from] });
    expect(await get<Paged<object>>(`cms/media/${picture}/uses`)).toMatchObject({ data: [from] });
    await http().delete(`/api/v1/cms/media/${picture}`).set(bearer(admin)).expect(409);
  });

  it('are deleted once no page shows them; an older version of a page comes back without them', async () => {
    const remove = (status: number) =>
      http().delete(`/api/v1/cms/shared-sections/${shared.id}`).set(bearer(admin)).expect(status);
    expect(errors(await remove(409))[0]).toMatchObject({ code: 'CMS_IN_USE' });
    const saved = await Promise.all(
      pages.map(({ id, version }) =>
        send<Page>('patch', `cms/pages/${id}`, { version, blocks: [] }),
      ),
    );
    await remove(204);
    const { id, version } = saved[0]!;
    const { data } = await get<Paged<{ id: string }>>(`cms/pages/${id}/revisions`);
    const back = await send<Page>('post', `cms/pages/${id}/revisions/${data[0]!.id}/restore`, {
      version,
    });
    expect(back.blocks.map((b) => b.type)).toEqual(['paragraph']);
  });
});
