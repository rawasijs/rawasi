import type { INestApplication } from '@nestjs/common';
import { PrismaClient } from '../../src/generated/prisma';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bearer, createTestApp, resetDatabase, tokenFor, type ErrorBody } from './harness';

type Post = {
  id: string;
  slug: string;
  title: string;
  tags: string[];
  featured: boolean;
  version: number;
  category: { id: string; slug: string } | null;
  author: { name: string } | null;
  readingMinutes: number;
};
type Card = { slug: string; title: string; excerpt: string; category: { slug: string } | null };
type Page<T> = { data: T[]; meta: { total: number } };

describe('cms posts and the blog', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  let admin: string;
  let viewer: string;
  const http = () => request(app.getHttpServer());
  const code = (res: { body: unknown }) => (res.body as ErrorBody).errors[0]!.code;
  let news: { id: string };
  let english: { id: string };

  const post = async (body: Record<string, unknown>, publishedAt?: string) => {
    const created = (
      await http().post('/api/v1/cms/posts').set(bearer(admin)).send(body).expect(201)
    ).body as Post;
    if (publishedAt)
      await http()
        .post(`/api/v1/cms/posts/${created.id}/publish`)
        .set(bearer(admin))
        .send({ publishedAt })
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

  it('keeps categories per language, their slugs made from their names', async () => {
    await http().post('/api/v1/cms/categories').set(bearer(viewer)).send({ name: 'x' }).expect(403);
    news = (
      await http()
        .post('/api/v1/cms/categories')
        .set(bearer(admin))
        .send({ name: 'الأخبار' })
        .expect(201)
    ).body as { id: string };
    expect(news).toMatchObject({ slug: 'الأخبار', locale: 'ar', postsCount: 0 });
    english = (
      await http()
        .post('/api/v1/cms/categories')
        .set(bearer(admin))
        .send({ name: 'News', locale: 'en' })
        .expect(201)
    ).body as { id: string };
    expect(english).toMatchObject({ slug: 'news', locale: 'en' });
    expect(
      code(
        await http()
          .post('/api/v1/cms/categories')
          .set(bearer(admin))
          .send({ name: 'y', slug: 'الأخبار' })
          .expect(409),
      ),
    ).toBe('CMS_SLUG_TAKEN');
    const list = (
      await http().get('/api/v1/cms/categories?locale=ar').set(bearer(viewer)).expect(200)
    ).body as Page<unknown>;
    expect(list.meta.total).toBe(1);
  });

  it('writes posts with a category in their language, tags and an author', async () => {
    const wrong = await http()
      .post('/api/v1/cms/posts')
      .set(bearer(admin))
      .send({ title: 'x', categoryId: english.id })
      .expect(400);
    expect((wrong.body as ErrorBody).errors[0]).toMatchObject({
      code: 'NOT_FOUND',
      field: 'categoryId',
    });
    const launch = await post(
      {
        title: 'إطلاق الموقع الجديد',
        categoryId: news.id,
        tags: [' رؤية 2030 ', 'Launch', 'launch'],
        featured: true,
        blocks: [{ type: 'paragraph', text: 'كلمة '.repeat(450) }],
      },
      '2026-12-01T09:00:00Z',
    );
    expect(launch).toMatchObject({
      slug: 'إطلاق-الموقع-الجديد',
      tags: ['رؤية 2030', 'launch'],
      featured: true,
      category: { id: news.id, slug: 'الأخبار' },
      author: { name: 'admin' },
      readingMinutes: 2,
    });
    await post(
      {
        title: 'شراكة مع جامعة الملك سعود',
        categoryId: news.id,
        tags: ['شراكات'],
        summary: 'اتفاقية تعاون',
      },
      '2026-12-05T09:00:00Z',
    );
    await post({ title: 'خبر لم يحن وقته', categoryId: news.id }, '2099-01-01T00:00:00Z');
    await post({ title: 'مسودة' });
    await post(
      { title: 'Launch day', locale: 'en', categoryId: english.id },
      '2026-12-02T09:00:00Z',
    );

    const mine = (
      await http()
        .get(`/api/v1/cms/posts?categoryId=${news.id}&state=scheduled`)
        .set(bearer(viewer))
        .expect(200)
    ).body as Page<Post>;
    expect(mine.data.map((p) => p.title)).toEqual(['خبر لم يحن وقته']);
    const tagged = (
      await http().get('/api/v1/cms/posts?tag=launch').set(bearer(viewer)).expect(200)
    ).body as Page<Post>;
    expect(tagged.meta.total).toBe(1);
    const featured = (
      await http().get('/api/v1/cms/posts?featured=true').set(bearer(viewer)).expect(200)
    ).body as Page<Post>;
    expect(featured.meta.total).toBe(1);
  });

  it('refuses to delete a category posts are filed under', async () => {
    expect(
      code(await http().delete(`/api/v1/cms/categories/${news.id}`).set(bearer(admin)).expect(409)),
    ).toBe('CMS_CATEGORY_IN_USE');
    const empty = (
      await http()
        .post('/api/v1/cms/categories')
        .set(bearer(admin))
        .send({ name: 'فارغ' })
        .expect(201)
    ).body as { id: string };
    await http().delete(`/api/v1/cms/categories/${empty.id}`).set(bearer(admin)).expect(204);
  });

  it('lists only what is live on the blog, newest first, by category or tag', async () => {
    const blog = (await http().get('/api/v1/site/posts').expect(200)).body as Page<Card>;
    expect(blog.data.map((p) => p.title)).toEqual([
      'شراكة مع جامعة الملك سعود',
      'إطلاق الموقع الجديد',
    ]);
    expect(blog.data[0]!.excerpt).toBe('اتفاقية تعاون');
    const category = (
      await http()
        .get(`/api/v1/site/posts?category=${encodeURIComponent('الأخبار')}`)
        .expect(200)
    ).body as Page<Card>;
    expect(category.meta.total).toBe(2);
    const tag = (
      await http()
        .get(`/api/v1/site/posts?tag=${encodeURIComponent('رؤية 2030')}`)
        .expect(200)
    ).body as Page<Card>;
    expect(tag.data.map((p) => p.title)).toEqual(['إطلاق الموقع الجديد']);
    const en = (await http().get('/api/v1/site/posts?locale=en').expect(200)).body as Page<Card>;
    expect(en.data.map((p) => p.title)).toEqual(['Launch day']);
    const cats = (await http().get('/api/v1/site/categories').expect(200)).body as {
      slug: string;
      postsCount: number;
    }[];
    expect(cats).toEqual([expect.objectContaining({ slug: 'الأخبار', postsCount: 2 })]);
  });

  it('shows a post with related ones, never a draft or one not due', async () => {
    const shown = (
      await http()
        .get(`/api/v1/site/posts/${encodeURIComponent('إطلاق-الموقع-الجديد')}`)
        .expect(200)
    ).body as Post & {
      related: Card[];
      author: { name: string };
    };
    expect(shown.related.map((p) => p.title)).toEqual(['شراكة مع جامعة الملك سعود']);
    expect(shown.author).toEqual({ name: 'admin' });
    await http()
      .get(`/api/v1/site/posts/${encodeURIComponent('خبر-لم-يحن-وقته')}`)
      .expect(404);
    await http()
      .get(`/api/v1/site/posts/${encodeURIComponent('مسودة')}`)
      .expect(404);
  });

  it('searches pages and posts, Arabic spellings matched', async () => {
    const hits = (
      await http()
        .get(`/api/v1/site/search?q=${encodeURIComponent('اطلاق')}`)
        .expect(200)
    ).body as Page<{ kind: string; title: string }>;
    expect(hits.data).toEqual([
      expect.objectContaining({ kind: 'post', title: 'إطلاق الموقع الجديد' }),
    ]);
    expect(
      (
        (
          await http()
            .get(`/api/v1/site/search?q=${encodeURIComponent('لم يحن')}`)
            .expect(200)
        ).body as Page<unknown>
      ).meta.total,
    ).toBe(0);
    expect(
      ((await http().get('/api/v1/site/search?q=%25%25').expect(200)).body as Page<unknown>).meta
        .total,
    ).toBe(0);
    await http().get('/api/v1/site/search?q=a').expect(400);
  });

  it('feeds the newest posts with their bodies, and maps every live address', async () => {
    const feed = (await http().get('/api/v1/site/feed').expect(200)).body as {
      title: string;
      contentHtml: string;
    }[];
    expect(feed.map((p) => p.title)).toEqual(['شراكة مع جامعة الملك سعود', 'إطلاق الموقع الجديد']);
    expect(feed[1]!.contentHtml).toMatch(/^<p>كلمة/);
    const map = (await http().get('/api/v1/site/sitemap').expect(200)).body as {
      kind: string;
      locale: string;
      slug: string;
    }[];
    expect(map.filter((e) => e.kind === 'post')).toHaveLength(3);
    expect(
      map
        .filter((e) => e.kind === 'category')
        .map((e) => e.slug)
        .sort(),
    ).toEqual(['news', 'الأخبار']);
  });

  it('changes a post, its old address following it', async () => {
    const launch = (
      await http().get('/api/v1/cms/posts?search=launch').set(bearer(admin)).expect(200)
    ).body as Page<Post>;
    const ar = launch.data.find((p) => p.slug.startsWith('إطلاق'))!;
    const { version } = (
      await http().get(`/api/v1/cms/posts/${ar.id}`).set(bearer(admin)).expect(200)
    ).body as Post;
    await http()
      .patch(`/api/v1/cms/posts/${ar.id}`)
      .set(bearer(admin))
      .send({ version, slug: 'launch', tags: [] })
      .expect(200);
    const moved = await http()
      .get(`/api/v1/site/posts/${encodeURIComponent('إطلاق-الموقع-الجديد')}`)
      .expect(404);
    expect((moved.body as ErrorBody).errors[0]).toMatchObject({
      code: 'CMS_MOVED',
      meta: { slug: 'launch' },
    });
    const revisions = (
      await http().get(`/api/v1/cms/posts/${ar.id}/revisions`).set(bearer(admin)).expect(200)
    ).body as Page<unknown>;
    expect(revisions.meta.total).toBe(1);
  });

  it('shows what went out and what is to come on a calendar, by the day in Riyadh', async () => {
    const { id } = await post({ title: 'في موعده' }, '2099-05-31T21:30:00.000Z');
    await post({ title: 'مسودة' });
    const read = (query: string, token = admin) =>
      http().get(`/api/v1/cms/calendar?${query}`).set(bearer(token));
    const june = await read('from=2099-06-01&to=2099-06-30').expect(200);
    expect(june.body).toEqual([
      expect.objectContaining({ id, kind: 'post', state: 'scheduled', title: 'في موعده' }),
    ]);
    expect((await read('from=2099-05-01&to=2099-05-31').expect(200)).body).toEqual([]);
    await read('from=2099-01-01&to=2099-06-01').expect(400);
    await read('from=June&to=2099-06-01').expect(400);
    await http().get('/api/v1/cms/calendar?from=2099-06-01&to=2099-06-30').expect(401);
  });
});
