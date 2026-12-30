import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CHANGE_SETS,
  makeChanges,
  setsToMake,
  withChange,
  type Body,
  type ChangeSet,
} from '../../prisma/content/changes';
import { PrismaClient } from '../../src/generated/prisma';
import { bearer, createTestApp, resetDatabase, tokenFor } from './harness';

const SET: ChangeSet = {
  key: 'new-name',
  about: 'The branch moved',
  entries: [
    {
      kind: 'page',
      locale: 'ar',
      slug: 'about',
      changes: [
        { what: 'the city', replace: 'جدة', with: 'الرياض' },
        { what: 'the button', field: 'label', replace: 'راسلنا', with: 'تواصل معنا' },
        { what: 'words it never said', replace: 'الدمام', with: 'الخبر' },
      ],
    },
    {
      kind: 'post',
      locale: 'ar',
      slug: 'opening',
      changes: [{ what: 'the city', replace: 'جدة', with: 'الرياض' }],
    },
    {
      kind: 'page',
      locale: 'en',
      slug: 'gone',
      changes: [{ what: 'the city', replace: 'Jeddah', with: 'Riyadh' }],
    },
  ],
};

describe('corrections to the words of a site already running', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  let admin: string;
  let page: { id: string };
  const http = () => request(app.getHttpServer());
  const post = async (path: string, body: object) =>
    (await http().post(`/api/v1/${path}`).set(bearer(admin)).send(body)).body as { id: string };
  const shown = async (path: string) =>
    (await http().get(`/api/v1/site/${path}`).expect(200)).body as Record<string, unknown>;

  beforeAll(async () => {
    await resetDatabase(prisma);
    app = await createTestApp();
    admin = await tokenFor(app, prisma, 'admin@example.com');
    const blocks = [
      { type: 'paragraph', text: 'فرعنا في جدة، ومكتبنا في جدة أيضًا. راسلنا.' },
      { type: 'button', label: 'راسلنا', href: '/contact' },
    ];
    page = await post('cms/pages', { title: 'من نحن', slug: 'about', summary: 'في جدة', blocks });
    await post(`cms/pages/${page.id}/publish`, {});
    const opened = await post('cms/posts', { title: 'افتتاح جدة', slug: 'opening', tags: ['فرع'] });
    await post(`cms/posts/${opened.id}/publish`, {});
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('tells what it would change, changing nothing', async () => {
    const reports = await makeChanges(prisma, SET, { save: false });
    expect(reports).toEqual([
      {
        entry: 'page ar/about',
        changed: ['the city', 'the button'],
        left: ['words it never said'],
      },
      { entry: 'post ar/opening', changed: ['the city'], left: [] },
      { entry: 'page en/gone', changed: [], left: ['nothing is at this address'] },
    ]);
    expect(await shown('pages/about')).toMatchObject({ summary: 'في جدة' });
  });

  it('changes what still says the old words, the page as it was kept in its history', async () => {
    await makeChanges(prisma, SET, { save: true });
    expect(await shown('pages/about')).toMatchObject({
      summary: 'في الرياض',
      blocks: [
        { type: 'paragraph', text: 'فرعنا في الرياض، ومكتبنا في الرياض أيضًا. راسلنا.' },
        { type: 'button', label: 'تواصل معنا', href: '/contact' },
      ],
    });
    expect(await shown('posts/opening')).toMatchObject({ title: 'افتتاح الرياض', tags: ['فرع'] });
    // It is found by what it says now.
    const found = await shown(`search?q=${encodeURIComponent('الرياض')}`);
    expect((found.data as object[]).length).toBe(2);

    const { data } = (
      await http().get(`/api/v1/cms/pages/${page.id}/revisions`).set(bearer(admin)).expect(200)
    ).body as { data: { id: string; version: number }[] };
    expect(data.map((r) => r.version)).toEqual([1]);
    const restored = (
      await http()
        .post(`/api/v1/cms/pages/${page.id}/revisions/${data[0]!.id}/restore`)
        .set(bearer(admin))
        .send({ version: 2 })
        .expect(200)
    ).body as { summary: string };
    expect(restored.summary).toBe('في جدة');
  });

  it('leaves what was edited in the admin, and finds nothing the second time', async () => {
    await makeChanges(prisma, SET, { save: true });
    const again = await makeChanges(prisma, SET, { save: true });
    expect(again.flatMap((r) => r.changed)).toEqual([]);
  });

  it('never touches what a section is, nor says a word twice', () => {
    const body: Body = {
      title: 'button',
      summary: null,
      seoTitle: null,
      seoDescription: null,
      blocks: [{ type: 'button', label: 'button', href: '/a' }],
    };
    const change = { what: 'x', replace: 'button', with: 'big button' };
    const once = withChange(body, change)!;
    expect(once.blocks).toEqual([{ type: 'button', label: 'big button', href: '/a' }]);
    expect(withChange(once, change)).toBeNull();
    expect(withChange(body, { ...change, field: 'title' })!.blocks).toEqual(body.blocks);
  });

  it('makes a set that waits only by its name', () => {
    const waiting = { ...SET, key: 'later', waits: true };
    expect(setsToMake([SET, waiting]).map((s) => s.key)).toEqual(['new-name']);
    expect(setsToMake([SET, waiting], 'later').map((s) => s.key)).toEqual(['later']);
    expect(() => setsToMake([SET], 'none')).toThrow('new-name');
    // The project's own file is read, and its example waits.
    expect(setsToMake(CHANGE_SETS, 'example')[0]!.entries).toHaveLength(1);
  });
});
