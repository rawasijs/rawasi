import type { INestApplication } from '@nestjs/common';
import { PrismaClient } from '../../src/generated/prisma';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bearer, createTestApp, pngOf, resetDatabase, tokenFor, type ErrorBody } from './harness';

type Media = {
  id: string;
  url: string;
  name: string;
  mime: string;
  alt: string;
  width: number | null;
  height: number | null;
  size: number;
};

describe('cms media library', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  let admin: string;
  let viewer: string;
  let image: Media;
  const http = () => request(app.getHttpServer());
  const code = (res: { body: unknown }) => (res.body as ErrorBody).errors[0]!.code;
  /** Where the API serves a file: the path part of its address. */
  const served = (m: Media) => new URL(m.url).pathname;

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

  it('takes an image by its bytes, sized, under its Arabic name', async () => {
    await http().post('/api/v1/cms/media').attach('file', pngOf(1, 1), 'a.png').expect(401);
    await http()
      .post('/api/v1/cms/media')
      .set(bearer(viewer))
      .attach('file', pngOf(1, 1), 'a.png')
      .expect(403);
    image = (
      await http()
        .post('/api/v1/cms/media')
        .set(bearer(admin))
        .field('alt', 'مبنى الشركة في الرياض')
        .attach('file', pngOf(1200, 630), { filename: 'صورة الغلاف.png', contentType: 'image/png' })
        .expect(201)
    ).body as Media;
    expect(image).toMatchObject({
      name: 'صورة الغلاف.png',
      mime: 'image/png',
      alt: 'مبنى الشركة في الرياض',
      width: 1200,
      height: 630,
      size: 33,
    });
    expect(image.url).toMatch(
      /^http:\/\/localhost:3000\/api\/v1\/site\/media\/cms\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.png$/,
    );
  });

  it('keeps an SVG as a drawing alone, whatever ran in it', async () => {
    const upload = (words: string) =>
      http()
        .post('/api/v1/cms/media')
        .set(bearer(admin))
        .attach(
          'file',
          Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 40">${words}</svg>`),
          'mark.svg',
        );
    const drawing = (await upload('<script>alert(1)</script><path d="M0 0h9"/>').expect(201))
      .body as { id: string; url: string; mime: string; width: number; height: number };
    expect(drawing).toMatchObject({ mime: 'image/svg+xml', width: 80, height: 40 });
    const file = await http().get(new URL(drawing.url).pathname).buffer(true).expect(200);
    expect(file.headers['content-type']).toBe('image/svg+xml');
    expect(file.headers['content-security-policy']).toContain('sandbox');
    const kept = (file.body as Buffer).toString();
    expect(kept).toContain('<path d="M0 0h9">');
    expect(kept).not.toContain('script');
    expect(code(await upload('<g>').expect(400))).toBe('SVG_UNREADABLE');
    await http().delete(`/api/v1/cms/media/${drawing.id}`).set(bearer(admin)).expect(204);
  });

  it('refuses what is not an image or a PDF, whatever it calls itself, and what is too big', async () => {
    const page = await http()
      .post('/api/v1/cms/media')
      .set(bearer(admin))
      .attach('file', Buffer.from('<html onload="alert(1)"/>'), {
        filename: 'x.png',
        contentType: 'image/png',
      })
      .expect(400);
    expect((page.body as ErrorBody).errors[0]).toMatchObject({
      code: 'FILE_TYPE_NOT_ALLOWED',
      field: 'file',
    });
    expect(
      code(await http().post('/api/v1/cms/media').set(bearer(admin)).field('alt', 'x').expect(400)),
    ).toBe('VALIDATION_ERROR');
    // MEDIA_MAX_MB is 1 in the tests.
    const big = await http()
      .post('/api/v1/cms/media')
      .set(bearer(admin))
      .attach('file', pngOf(10, 10, 1024 * 1024), 'big.png')
      .expect(413);
    expect(code(big)).toBe('FILE_TOO_LARGE');
    const pdf = (
      await http()
        .post('/api/v1/cms/media')
        .set(bearer(admin))
        .attach('file', Buffer.from('%PDF-1.7\n%…'), 'profile.pdf')
        .expect(201)
    ).body as Media;
    expect(pdf).toMatchObject({ mime: 'application/pdf', width: null, height: null });
    const images = (
      await http().get('/api/v1/cms/media?kind=image').set(bearer(viewer)).expect(200)
    ).body as { data: Media[] };
    expect(images.data.map((m) => m.id)).toEqual([image.id]);
    const found = (
      await http()
        .get(`/api/v1/cms/media?search=${encodeURIComponent('الغلاف')}`)
        .set(bearer(viewer))
        .expect(200)
    ).body as { data: Media[] };
    expect(found.data).toHaveLength(1);
  });

  it('serves a file to anyone, cached for good, and only the library’s', async () => {
    const res = await http().get(served(image)).expect(200);
    expect(res.headers['content-type']).toBe('image/png');
    expect(res.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    expect(res.headers['cross-origin-resource-policy']).toBe('cross-origin');
    expect(res.headers['content-security-policy']).toContain("default-src 'none'");
    expect(
      Buffer.from(res.body as Buffer)
        .subarray(12, 16)
        .toString(),
    ).toBe('IHDR');
    await http()
      .get(served(image))
      .set('If-None-Match', res.headers.etag as string)
      .expect(304);
    await http().get('/api/v1/site/media/cms/2026/12/nothing.png').expect(404);
    await http().get('/api/v1/site/media/../../etc/passwd').expect(404);
  });

  it('changes alt text, and keeps a file the site shows', async () => {
    const changed = (
      await http()
        .patch(`/api/v1/cms/media/${image.id}`)
        .set(bearer(admin))
        .send({ alt: 'واجهة المبنى' })
        .expect(200)
    ).body as Media;
    expect(changed.alt).toBe('واجهة المبنى');
    const page = (
      await http()
        .post('/api/v1/cms/pages')
        .set(bearer(admin))
        .send({ title: 'معرض', blocks: [{ type: 'image', mediaId: image.id, caption: 'المقر' }] })
        .expect(201)
    ).body as { id: string; media: Media[] };
    expect(page.media.map((m) => m.id)).toEqual([image.id]);
    const uses = `/api/v1/cms/media/${image.id}/uses`;
    expect((await http().get(uses).set(bearer(viewer)).expect(200)).body).toMatchObject({
      data: [{ kind: 'page', title: 'معرض', locale: 'ar', id: page.id }],
      meta: { total: 1, page: 1 },
    });
    await http().get(uses).expect(401);
    await http().get(`${uses}?limit=1000`).set(bearer(admin)).expect(400);
    await http()
      .get(`/api/v1/cms/media/${crypto.randomUUID()}/uses`)
      .set(bearer(admin))
      .expect(404);
    const inUse = await http()
      .delete(`/api/v1/cms/media/${image.id}`)
      .set(bearer(admin))
      .expect(409);
    expect((inUse.body as ErrorBody).errors[0]).toMatchObject({
      code: 'CMS_MEDIA_IN_USE',
      meta: { pages: 1, posts: 0, logo: false },
    });
    // A PDF is no cover.
    const pdf = (await http().get('/api/v1/cms/media?kind=document').set(bearer(admin)).expect(200))
      .body as { data: Media[] };
    const cover = await http()
      .post('/api/v1/cms/pages')
      .set(bearer(admin))
      .send({ title: 'x', coverId: pdf.data[0]!.id })
      .expect(400);
    expect((cover.body as ErrorBody).errors[0]).toMatchObject({
      code: 'FILE_TYPE_NOT_ALLOWED',
      field: 'coverId',
    });

    await http().delete(`/api/v1/cms/pages/${page.id}`).set(bearer(admin)).expect(204);
    await http().delete(`/api/v1/cms/media/${image.id}`).set(bearer(viewer)).expect(403);
    await http().delete(`/api/v1/cms/media/${image.id}`).set(bearer(admin)).expect(204);
    await http().get(served(image)).expect(404);
    await http().get(`/api/v1/cms/media/${image.id}`).set(bearer(admin)).expect(404);
  });
});
