import type { INestApplication } from '@nestjs/common';
import { PrismaClient } from '../../src/generated/prisma';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bearer, createTestApp, pngOf, resetDatabase, signIn, type ErrorBody } from './harness';

type Attachment = {
  id: string;
  fileName: string;
  contentType: string;
  size: number;
  uploadedBy: { name: string } | null;
};
const URL = '/api/v1/attachments';
const PDF = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n');

/** Files attached to the app's records. */
describe('attachments', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  let owner: string;
  let viewer: string;
  let other: string;
  // rawasi:feature organizations
  let otherOrganization: string;
  // rawasi:end organizations
  const http = () => request(app.getHttpServer());
  const code = (res: { body: unknown }) => (res.body as ErrorBody).errors[0]!.code;
  const target = { entityType: 'roles', entityId: 'r-1' };

  beforeAll(async () => {
    // rawasi:feature organizations
    const seed = await resetDatabase(prisma);
    otherOrganization = seed.other.id;
    // rawasi:end organizations
    app = await createTestApp();
    owner = (await signIn(app, 'admin@example.com')).accessToken;
    viewer = (await signIn(app, 'viewer@example.com')).accessToken;
    other = (await signIn(app, 'other@example.com')).accessToken;
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('attaches a PDF and an image, lists them newest first, serves and deletes them', async () => {
    const pdf = (
      await http()
        .post(URL)
        .set(bearer(owner))
        .field(target)
        .attach('file', PDF, { filename: 'عقد.pdf', contentType: 'application/pdf' })
        .expect(201)
    ).body as Attachment;
    expect(pdf).toMatchObject({ fileName: 'عقد.pdf', contentType: 'application/pdf' });
    expect(pdf.uploadedBy?.name).toBeTruthy();
    await http()
      .post(URL)
      .set(bearer(owner))
      .field(target)
      .attach('file', pngOf(2, 2), 'photo.png')
      .expect(201);

    const list = (await http().get(URL).query(target).set(bearer(viewer)).expect(200))
      .body as Attachment[];
    expect(list.map((a) => a.fileName)).toEqual(['photo.png', 'عقد.pdf']);

    const file = await http()
      .get(`${URL}/${pdf.id}/file`)
      .set(bearer(viewer))
      .buffer(true)
      .parse((res, done) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => done(null, Buffer.concat(chunks)));
      })
      .expect(200);
    expect(file.headers['content-type']).toBe('application/pdf');
    expect(file.headers['content-disposition']).toMatch(/^attachment;/);
    expect(Buffer.compare(file.body as Buffer, PDF)).toBe(0);

    await http().delete(`${URL}/${pdf.id}`).set(bearer(owner)).expect(204);
    await http().get(`${URL}/${pdf.id}/file`).set(bearer(owner)).expect(404);
  });

  it('refuses a file that is not a PDF or an image, and an unknown kind of record', async () => {
    const html = await http()
      .post(URL)
      .set(bearer(owner))
      .field(target)
      .attach('file', Buffer.from('<html><script>alert(1)</script>'), {
        filename: 'x.pdf',
        contentType: 'application/pdf',
      })
      .expect(400);
    expect(code(html)).toBe('FILE_TYPE_NOT_ALLOWED');
    await http()
      .post(URL)
      .set(bearer(owner))
      .field({ entityType: 'nothing', entityId: 'x' })
      .attach('file', PDF, 'a.pdf')
      .expect(400);
    await http().post(URL).set(bearer(owner)).field(target).expect(400);
  });

  it('needs a sign-in, and the keys: a member views but does not attach or delete', async () => {
    await http().get(URL).query(target).expect(401);
    await http()
      .post(URL)
      .set(bearer(viewer))
      .field(target)
      .attach('file', PDF, 'a.pdf')
      .expect(403);
  });

  // rawasi:feature organizations
  it('keeps each organization’s files to itself', async () => {
    const mine = (
      await http()
        .post(URL)
        .set(bearer(owner))
        .field(target)
        .attach('file', PDF, 'mine.pdf')
        .expect(201)
    ).body as Attachment;
    const theirs = (
      await http().get(URL).query(target).set(bearer(other, otherOrganization)).expect(200)
    ).body as Attachment[];
    expect(theirs).toEqual([]);
    await http().get(`${URL}/${mine.id}/file`).set(bearer(other, otherOrganization)).expect(404);
    await http().delete(`${URL}/${mine.id}`).set(bearer(other, otherOrganization)).expect(404);
  });
  // rawasi:end organizations
});
