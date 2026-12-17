import type { INestApplication } from '@nestjs/common';
import { PrismaClient } from '../../src/generated/prisma';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  addPerson,
  bearer,
  createTestApp,
  resetDatabase,
  tokenFor,
  type ErrorBody,
} from './harness';

type Page = {
  id: string;
  locale: string;
  slug: string;
  title: string;
  status: string;
  state: string;
  version: number;
  publishedAt: string | null;
  url: string;
  blocks: { type: string }[];
  translations: { id: string; locale: string }[];
  translationOf: { id: string } | null;
};

describe('cms pages', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  let admin: string;
  let viewer: string;
  let writer: string;
  const http = () => request(app.getHttpServer());
  const errors = (res: { body: unknown }) => (res.body as ErrorBody).errors;
  const code = (res: { body: unknown }) => errors(res)[0]!.code;

  const create = async (body: Record<string, unknown>, token = admin) =>
    (await http().post('/api/v1/cms/pages').set(bearer(token)).send(body).expect(201)).body as Page;

  beforeAll(async () => {
    await resetDatabase(prisma);
    app = await createTestApp();
    admin = await tokenFor(app, prisma, 'admin@example.com');
    viewer = await tokenFor(app, prisma, 'viewer@example.com');
    // Writes and changes pages, never publishes them.
    const writers = await prisma.role.create({
      data: {
        name: 'Writers',
        permissions: ['cms-pages:view', 'cms-pages:create', 'cms-pages:update'],
      },
    });
    await addPerson(prisma, 'writer@example.com', null, { staffRoleId: writers.id });
    writer = await tokenFor(app, prisma, 'writer@example.com');
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('writes a draft, its slug made from an Arabic title', async () => {
    await http().post('/api/v1/cms/pages').send({ title: 'x' }).expect(401);
    await http().post('/api/v1/cms/pages').set(bearer(viewer)).send({ title: 'x' }).expect(403);
    const page = await create(
      {
        title: 'من نحن',
        summary: ' شركة سعودية ',
        blocks: [
          { type: 'heading', text: 'قصتنا' },
          { type: 'paragraph', text: 'بدأنا **2010** في الرياض.' },
        ],
      },
      writer,
    );
    expect(page).toMatchObject({
      locale: 'ar',
      slug: 'من-نحن',
      summary: 'شركة سعودية',
      status: 'draft',
      state: 'draft',
      version: 1,
      publishedAt: null,
      url: 'http://localhost:5174/%D9%85%D9%86-%D9%86%D8%AD%D9%86',
      blocks: [
        { type: 'heading', level: 2, text: 'قصتنا' },
        { type: 'paragraph', text: 'بدأنا **2010** في الرياض.' },
      ],
    });
    // The same title again: numbered.
    expect((await create({ title: 'من نحن' })).slug).toBe('من-نحن-2');
  });

  it('refuses a taken, malformed or reserved slug, and wrong blocks with their places', async () => {
    expect(
      code(
        await http()
          .post('/api/v1/cms/pages')
          .set(bearer(admin))
          .send({ title: 'a', slug: 'من-نحن' })
          .expect(409),
      ),
    ).toBe('CMS_SLUG_TAKEN');
    const malformed = await http()
      .post('/api/v1/cms/pages')
      .set(bearer(admin))
      .send({ title: 'a', slug: 'Not A Slug' })
      .expect(400);
    expect(errors(malformed)[0]).toMatchObject({
      code: 'CMS_SLUG_INVALID',
      field: 'slug',
      meta: { reason: 'format' },
    });
    const reserved = await http()
      .post('/api/v1/cms/pages')
      .set(bearer(admin))
      .send({ title: 'a', slug: 'blog' })
      .expect(400);
    expect(errors(reserved)[0]).toMatchObject({
      code: 'CMS_SLUG_INVALID',
      meta: { reason: 'reserved' },
    });
    const blocks = await http()
      .post('/api/v1/cms/pages')
      .set(bearer(admin))
      .send({
        title: 'b',
        blocks: [
          { type: 'paragraph', text: '' },
          { type: 'button', label: 'x', href: 'javascript:alert(1)' },
          { type: 'image', mediaId: '00000000-0000-4000-8000-000000000000' },
          { type: 'script' },
        ],
      })
      .expect(400);
    expect(
      errors(blocks).map((e) => [e.field, (e as { meta?: { reason?: string } }).meta?.reason]),
    ).toEqual([
      ['blocks.0.text', 'BLOCK_TEXT_REQUIRED'],
      ['blocks.1.href', 'BLOCK_LINK_INVALID'],
      ['blocks.3', 'BLOCK_TYPE_UNKNOWN'],
    ]);
    // A block pointing at no image in the library.
    const image = await http()
      .post('/api/v1/cms/pages')
      .set(bearer(admin))
      .send({
        title: 'c',
        blocks: [{ type: 'image', mediaId: '00000000-0000-4000-8000-000000000000' }],
      })
      .expect(400);
    expect(errors(image)[0]).toMatchObject({
      code: 'CMS_BLOCK_INVALID',
      field: 'blocks.0.mediaId',
    });
    await http().post('/api/v1/cms/pages').set(bearer(admin)).send({ title: '' }).expect(400);
  });

  it('lists and searches pages, Arabic spellings matched', async () => {
    const list = (q = '') =>
      http()
        .get(`/api/v1/cms/pages${q}`)
        .set(bearer(viewer))
        .expect(200)
        .then((r) => r.body as { data: Page[]; meta: { total: number } });
    expect((await list()).meta.total).toBe(2);
    expect((await list('?search=الرياض')).data).toHaveLength(1);
    // «بدأنا» stored, «بدانا» typed: the search text is normalized on both sides.
    expect((await list(`?search=${encodeURIComponent('بدانا')}`)).data).toHaveLength(1);
    expect((await list('?state=published')).meta.total).toBe(0);
    expect((await list('?locale=en')).meta.total).toBe(0);
    const lookup = (
      await http().get('/api/v1/cms/pages/lookup?search=نحن').set(bearer(viewer)).expect(200)
    ).body as {
      data: { title: string; path: string }[];
      meta: { limit: number };
    };
    expect(lookup.meta.limit).toBe(15);
    expect(lookup.data.map((p) => p.path).sort()).toEqual(
      ['من-نحن', 'من-نحن-2'].map((slug) => `/${encodeURIComponent(slug)}`).sort(),
    );
  });

  it('saves the version opened, keeps the one before, refuses a stale save', async () => {
    const page = await create({ title: 'الخدمات', blocks: [{ type: 'paragraph', text: 'أولى' }] });
    const saved = (
      await http()
        .patch(`/api/v1/cms/pages/${page.id}`)
        .set(bearer(writer))
        .send({ version: 1, blocks: [{ type: 'paragraph', text: 'ثانية' }] })
        .expect(200)
    ).body as Page;
    expect(saved.version).toBe(2);
    const stale = await http()
      .patch(`/api/v1/cms/pages/${page.id}`)
      .set(bearer(admin))
      .send({ version: 1, title: 'قديم' })
      .expect(409);
    expect(errors(stale)[0]).toMatchObject({ code: 'CMS_EDIT_CONFLICT', meta: { version: 2 } });

    const revisions = (
      await http().get(`/api/v1/cms/pages/${page.id}/revisions`).set(bearer(viewer)).expect(200)
    ).body as {
      data: { id: string; version: number; title: string }[];
    };
    expect(revisions.data).toHaveLength(1);
    expect(revisions.data[0]).toMatchObject({ version: 1, title: 'الخدمات' });
    const restored = (
      await http()
        .post(`/api/v1/cms/pages/${page.id}/revisions/${revisions.data[0]!.id}/restore`)
        .set(bearer(writer))
        .send({ version: 2 })
        .expect(200)
    ).body as Page;
    expect(restored).toMatchObject({ version: 3, blocks: [{ type: 'paragraph', text: 'أولى' }] });
    await http()
      .post(`/api/v1/cms/pages/${page.id}/revisions/${revisions.data[0]!.id}/restore`)
      .set(bearer(writer))
      .send({ version: 2 })
      .expect(409);
    await http()
      .patch('/api/v1/cms/pages/00000000-0000-4000-8000-000000000000')
      .set(bearer(admin))
      .send({ version: 1 })
      .expect(404);
  });

  it('publishes only with the publish permission, now or later', async () => {
    const page = await create({ title: 'سياسة الخصوصية', slug: 'privacy' });
    await http()
      .post(`/api/v1/cms/pages/${page.id}/publish`)
      .set(bearer(writer))
      .send({})
      .expect(403);
    await http().get('/api/v1/site/pages/privacy').expect(404);

    const later = (
      await http()
        .post(`/api/v1/cms/pages/${page.id}/publish`)
        .set(bearer(admin))
        .send({ publishedAt: '2099-01-01T00:00:00Z' })
        .expect(200)
    ).body as Page;
    expect(later).toMatchObject({ status: 'published', state: 'scheduled' });
    await http().get('/api/v1/site/pages/privacy').expect(404);

    const now = (
      await http()
        .post(`/api/v1/cms/pages/${page.id}/publish`)
        .set(bearer(admin))
        .send({ publishedAt: '2026-01-01T00:00:00Z' })
        .expect(200)
    ).body as Page;
    expect(now.state).toBe('published');
    const live = (await http().get('/api/v1/site/pages/privacy').expect(200)).body as Page;
    expect(live).toMatchObject({ slug: 'privacy', title: 'سياسة الخصوصية', alternates: [] });

    await http().post(`/api/v1/cms/pages/${page.id}/archive`).set(bearer(admin)).expect(200);
    await http().get('/api/v1/site/pages/privacy').expect(404);
    const draft = (
      await http().post(`/api/v1/cms/pages/${page.id}/unpublish`).set(bearer(admin)).expect(200)
    ).body as Page;
    expect(draft).toMatchObject({ status: 'draft', publishedAt: '2026-01-01T00:00:00.000Z' });
  });

  it('sends a published page’s old address on to the new one', async () => {
    const page = await create({ title: 'اتصل بنا', slug: 'call-us' });
    await http()
      .post(`/api/v1/cms/pages/${page.id}/publish`)
      .set(bearer(admin))
      .send({})
      .expect(200);
    await http()
      .patch(`/api/v1/cms/pages/${page.id}`)
      .set(bearer(admin))
      .send({ version: 1, slug: 'reach-us' })
      .expect(200);
    const moved = await http().get('/api/v1/site/pages/call-us').expect(404);
    expect(errors(moved)[0]).toMatchObject({ code: 'CMS_MOVED', meta: { slug: 'reach-us' } });
    // A new page taking the old address owns it.
    const other = await create({ title: 'جديدة', slug: 'call-us' });
    await http()
      .post(`/api/v1/cms/pages/${other.id}/publish`)
      .set(bearer(admin))
      .send({})
      .expect(200);
    expect(((await http().get('/api/v1/site/pages/call-us').expect(200)).body as Page).id).toBe(
      other.id,
    );
  });

  it('links a translation, both ways, and shows the site its other language', async () => {
    const ar = await create({ title: 'الشروط', slug: 'terms' });
    const en = await create({
      title: 'Terms',
      slug: 'terms',
      locale: 'en',
      translationOfId: ar.id,
    });
    expect(en.translationOf).toMatchObject({ id: ar.id });
    const original = (await http().get(`/api/v1/cms/pages/${ar.id}`).set(bearer(admin)).expect(200))
      .body as Page;
    expect(original.translations.map((t) => t.locale)).toEqual(['en']);
    // Same language, a translation of a translation, a second English one: refused.
    for (const [body, reason] of [
      [{ title: 'x', translationOfId: ar.id }, 'same-locale'],
      [{ title: 'x', locale: 'ar', translationOfId: en.id }, 'translation'],
      [{ title: 'y', locale: 'en', translationOfId: ar.id }, 'taken'],
    ] as const) {
      const res = await http().post('/api/v1/cms/pages').set(bearer(admin)).send(body).expect(400);
      expect(errors(res)[0]).toMatchObject({ code: 'CMS_TRANSLATION_INVALID', meta: { reason } });
    }
    for (const p of [ar, en])
      await http()
        .post(`/api/v1/cms/pages/${p.id}/publish`)
        .set(bearer(admin))
        .send({})
        .expect(200);
    const live = (await http().get('/api/v1/site/pages/terms?locale=en').expect(200)).body as {
      title: string;
      alternates: unknown[];
    };
    expect(live).toMatchObject({ title: 'Terms', alternates: [{ locale: 'ar', slug: 'terms' }] });
  });

  it('previews a draft on the site through a link, an hour long', async () => {
    const page = await create({ title: 'مسودة سرية', slug: 'secret' });
    await http().get('/api/v1/site/pages/secret').expect(404);
    const link = (
      await http().post(`/api/v1/cms/pages/${page.id}/preview`).set(bearer(viewer)).expect(200)
    ).body as { url: string };
    expect(link.url).toMatch(/^http:\/\/localhost:5174\/preview\?token=/);
    const token = new URL(link.url).searchParams.get('token')!;
    const shown = (
      await http()
        .get(`/api/v1/site/preview?token=${encodeURIComponent(token)}`)
        .expect(200)
    ).body as {
      kind: string;
      page: { title: string; publishedAt: null };
      post: null;
    };
    expect(shown).toMatchObject({
      kind: 'page',
      page: { title: 'مسودة سرية', publishedAt: null },
      post: null,
    });
    expect(code(await http().get('/api/v1/site/preview?token=nope').expect(404))).toBe(
      'CMS_PREVIEW_INVALID',
    );
    // An access token is no preview token.
    await http().get(`/api/v1/site/preview?token=${admin}`).expect(404);
  });

  it('deletes a page with its history', async () => {
    const page = await create({ title: 'مؤقتة' });
    await http()
      .patch(`/api/v1/cms/pages/${page.id}`)
      .set(bearer(admin))
      .send({ version: 1, title: 'مؤقتة 2' })
      .expect(200);
    await http().delete(`/api/v1/cms/pages/${page.id}`).set(bearer(writer)).expect(403);
    await http().delete(`/api/v1/cms/pages/${page.id}`).set(bearer(admin)).expect(204);
    await http().get(`/api/v1/cms/pages/${page.id}`).set(bearer(admin)).expect(404);
    expect(await prisma.cmsRevision.count({ where: { entryId: page.id } })).toBe(0);
  });
});
