import type { JobQueue } from '@rawasi/nest-jobs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { trashStub } from '../../../trash/tests/trash.stub';
import type { PrismaService } from '../../../../database/prisma.service';
import type { ICmsContentRepository } from '../../common/content.repository';
import { IndexNow } from '../../seo/indexnow/indexnow';
import type { ICmsSettingsRepository } from '../../settings/interfaces/settings.repository.interface';
import { MediaUrls } from '../../common/media-urls';
import {
  contentRepo,
  entriesWith,
  fakePrisma,
  NOW,
  pageRow,
  testEnv,
  TX,
  type Mocked,
} from '../../common/tests/fixtures';
import type { ICmsPostsRepository, PostRow } from '../interfaces/posts.repository.interface';
import { CmsPostsService } from '../posts.service';

const row = (over: Partial<PostRow> = {}): PostRow => ({
  ...pageRow({ id: 'post1', slug: 'hello', title: 'مرحبا' }),
  categoryId: null,
  tags: [],
  featured: false,
  authorId: 'u0',
  readingMinutes: 0,
  cover: null,
  category: null,
  author: { id: 'u0', name: 'سارة' },
  updatedBy: null,
  translationOf: null,
  translations: [],
  ...over,
});

describe('CmsPostsService', () => {
  let posts: Mocked<ICmsPostsRepository>;
  let content: Mocked<ICmsContentRepository>;
  let jobs: { enqueue: ReturnType<typeof vi.fn> };
  let indexNow: IndexNow;
  let service: CmsPostsService;

  beforeEach(() => {
    posts = {
      findPage: vi.fn().mockResolvedValue({ rows: [row()], total: 1 }),
      lookup: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
      findById: vi.fn().mockResolvedValue(row()),
      takenSlugs: vi.fn().mockResolvedValue([]),
      translationOf: vi.fn().mockResolvedValue(false),
      categoryLocale: vi.fn().mockResolvedValue('ar'),
      create: vi.fn().mockResolvedValue({ id: 'post1' }),
      updateIfVersion: vi.fn().mockResolvedValue(true),
      setStatus: vi.fn(),
      delete: vi.fn(),
    };
    content = contentRepo();
    jobs = { enqueue: vi.fn().mockResolvedValue(undefined) };
    indexNow = new IndexNow(
      jobs as unknown as JobQueue,
      { find: vi.fn(), saveSeo: vi.fn() } as unknown as ICmsSettingsRepository,
      { ...testEnv(), SITE_URL: 'https://acme.sa' },
      () => NOW,
    );
    service = new CmsPostsService(
      posts as unknown as ICmsPostsRepository,
      entriesWith(content),
      new MediaUrls(testEnv()),
      fakePrisma<PrismaService>(),
      () => NOW,
      indexNow,
      trashStub(),
    );
  });

  it('writes a post by its author, tags cleaned, minutes counted', async () => {
    await service.create(
      {
        title: 'Hello',
        tags: [' Saudi ', 'saudi'],
        categoryId: 'c1',
        featured: true,
        blocks: [{ type: 'paragraph', text: 'كلمة '.repeat(400) }],
      },
      'u1',
    );
    expect(posts.create).toHaveBeenCalledWith(
      expect.objectContaining({
        slug: 'hello',
        tags: ['saudi'],
        categoryId: 'c1',
        featured: true,
        authorId: 'u1',
        readingMinutes: 2,
      }),
      TX,
    );
  });

  it('files a post only under a category in its language', async () => {
    posts.categoryLocale.mockResolvedValue('en');
    await expect(service.create({ title: 'x', categoryId: 'c-en' }, 'u1')).rejects.toMatchObject({
      items: [expect.objectContaining({ code: 'NOT_FOUND', field: 'categoryId' })],
    });
    posts.categoryLocale.mockResolvedValue(null);
    await expect(
      service.update('post1', { version: 1, categoryId: 'gone' }, 'u1'),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('filters the list and answers the picker with paths', async () => {
    await service.list({ page: 1, limit: 20, tag: 'saudi', featured: true, categoryId: 'c1' });
    expect(posts.findPage).toHaveBeenCalledWith(
      expect.objectContaining({ tag: 'saudi', featured: true, categoryId: 'c1', now: NOW }),
    );
    posts.lookup.mockResolvedValue({
      rows: [{ id: 'post1', locale: 'en', slug: 'hi', title: 'Hi', status: 'draft' }],
      total: 1,
    });
    const picker = await service.lookup({ page: 1, limit: 15 });
    expect(picker.data).toEqual([
      { id: 'post1', title: 'Hi', locale: 'en', slug: 'hi', path: '/en/blog/hi' },
    ]);
  });

  it('restores a revision, leaving a category of another language out', async () => {
    content.revision.mockResolvedValue({
      id: 'r1',
      version: 1,
      createdAt: NOW,
      author: null,
      snapshot: {
        title: 'قديم',
        slug: 'hello',
        summary: null,
        blocks: [],
        seoTitle: null,
        seoDescription: null,
        coverId: null,
        categoryId: 'c-en',
        tags: ['a'],
        featured: true,
      },
    });
    posts.categoryLocale.mockResolvedValue('en');
    await service.restore('post1', 'r1', 1, 'u1');
    expect(posts.updateIfVersion).toHaveBeenCalledWith(
      'post1',
      1,
      expect.objectContaining({
        title: 'قديم',
        categoryId: null,
        tags: ['a'],
        featured: true,
        version: 2,
      }),
      TX,
    );
    expect(content.addRevision).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'post', version: 1 }),
      TX,
    );
    await expect(service.restore('post1', 'r1', 5, 'u1')).rejects.toMatchObject({ status: 409 });
  });
});
