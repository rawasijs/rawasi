import type { Block } from '@rawasi/cms';
import type { JobQueue } from '@rawasi/nest-jobs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { trashStub } from '../../../trash/tests/trash.stub';
import type { PrismaService } from '../../../../database/prisma.service';
import type { ICmsContentRepository } from '../../common/content.repository';
import { IndexNow } from '../../seo/indexnow/indexnow';
import type { ICmsLinksService } from '../../links/interfaces/links.service.interface';
import type { ICmsSettingsRepository } from '../../settings/interfaces/settings.repository.interface';
import { MediaUrls } from '../../common/media-urls';
import {
  contentRepo,
  entriesWith,
  fakePrisma,
  linksService,
  NOW,
  pageRow,
  testEnv,
  TX,
  type Mocked,
} from '../../common/tests/fixtures';
import type { ICmsPagesRepository, PageRow } from '../interfaces/pages.repository.interface';
import { CmsPagesService } from '../pages.service';

const row = (over: Partial<PageRow> = {}): PageRow => ({
  ...pageRow(),
  cover: null,
  updatedBy: { id: 'u0', name: 'سارة' },
  translationOf: null,
  translations: [],
  homeOf: [],
  ...over,
});

describe('CmsPagesService', () => {
  let pages: Mocked<ICmsPagesRepository>;
  let content: Mocked<ICmsContentRepository>;
  let jobs: { enqueue: ReturnType<typeof vi.fn> };
  let indexNow: IndexNow;
  let links: Mocked<ICmsLinksService>;
  let settings: { saveHome: ReturnType<typeof vi.fn> };
  let service: CmsPagesService;

  beforeEach(() => {
    pages = {
      findPage: vi.fn(),
      lookup: vi.fn(),
      findById: vi.fn().mockResolvedValue(row()),
      takenSlugs: vi.fn().mockResolvedValue([]),
      translationOf: vi.fn().mockResolvedValue(false),
      create: vi.fn().mockResolvedValue({ id: 'p1' }),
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
    links = linksService();
    settings = { saveHome: vi.fn() };
    service = new CmsPagesService(
      pages as unknown as ICmsPagesRepository,
      settings as unknown as ICmsSettingsRepository,
      entriesWith(content, testEnv(), links),
      new MediaUrls(testEnv()),
      fakePrisma<PrismaService>(),
      () => NOW,
      indexNow,
      trashStub(),
    );
  });

  it('lists pages with their state and address, never their bodies', async () => {
    pages.findPage.mockResolvedValue({
      rows: [
        row({
          status: 'published',
          publishedAt: new Date('2099-01-01'),
          translations: [{ id: 'e', locale: 'en', slug: 'x', title: 'x', status: 'draft' }],
        }),
      ],
      total: 21,
    });
    const page = await service.list({ page: 2, limit: 20, state: 'scheduled' });
    expect(pages.findPage).toHaveBeenCalledWith({
      search: undefined,
      locale: undefined,
      state: 'scheduled',
      now: NOW,
      skip: 20,
      take: 20,
    });
    expect(page.data[0]).toMatchObject({
      state: 'scheduled',
      translatedTo: ['en'],
      url: `https://acme.sa/${encodeURIComponent('من-نحن')}`,
    });
    expect(page.data[0]).not.toHaveProperty('blocks');
    expect(page.meta.totalPages).toBe(2);
  });

  it('writes a draft under a free slug, which it claims from old addresses', async () => {
    pages.takenSlugs.mockResolvedValue(['من-نحن']);
    await service.create({ title: 'من نحن', blocks: [{ type: 'paragraph', text: 'نص' }] }, 'u1');
    expect(pages.create).toHaveBeenCalledWith(
      expect.objectContaining({
        locale: 'ar',
        slug: 'من-نحن-2',
        excerpt: 'نص',
        updatedById: 'u1',
        mediaIds: [],
      }),
      TX,
    );
    expect(content.releaseOldSlug).toHaveBeenCalledWith('page', 'ar', 'من-نحن-2', TX);
  });

  it('keeps the pages of the site a body leads to, and says what they are', async () => {
    const target = { path: '/خدماتنا', kind: 'page', title: 'خدماتنا', state: 'open' };
    links.targetsOf.mockResolvedValue([target]);
    const blocks: Block[] = [
      {
        type: 'paragraph',
        text: 'اقرأ عن [خدماتنا](/خدماتنا/) أو [زرنا](https://maps.google.com/x)',
      },
      { type: 'button', label: 'اطلب', href: '/خدماتنا?from=about#prices' },
    ];
    await service.create({ title: 'من نحن', blocks }, 'u1');
    expect(pages.create).toHaveBeenCalledWith(
      expect.objectContaining({ links: ['/خدماتنا'], frame: 'site' }),
      TX,
    );
    await service.update('p1', { version: 1, blocks, frame: 'minimal' }, 'u1');
    expect(pages.updateIfVersion).toHaveBeenCalledWith(
      'p1',
      1,
      expect.objectContaining({ links: ['/خدماتنا'], frame: 'minimal' }),
      TX,
    );
    pages.findById.mockResolvedValue(row({ blocks: blocks as unknown as PageRow['blocks'] }));
    expect(await service.get('p1')).toMatchObject({ links: [target], frame: 'site' });
    expect(links.targetsOf).toHaveBeenLastCalledWith([
      '/خدماتنا/',
      'https://maps.google.com/x',
      '/خدماتنا?from=about#prices',
    ]);
  });

  it('copies a page as a draft at an address of its own', async () => {
    pages.findById.mockResolvedValue(
      row({
        ...{ status: 'published', publishedAt: NOW, version: 7, frame: 'none', noindex: true },
        blocks: [{ type: 'paragraph', text: 'نص' }],
      }),
    );
    await service.duplicate('p1', 'u1');
    expect(pages.create).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'من نحن (نسخة)',
        slug: 'من-نحن-نسخة',
        blocks: [{ type: 'paragraph', text: 'نص' }],
        ...{ frame: 'none', noindex: true, updatedById: 'u1' },
      }),
      TX,
    );
    const [data] = pages.create.mock.calls[0] as [object];
    for (const left of ['status', 'publishedAt', 'translationOfId'])
      expect((data as Record<string, unknown>)[left] ?? null).toBeNull();
    pages.findById.mockResolvedValue(row({ locale: 'en', title: 'About', slug: 'about' }));
    await service.duplicate('p1', 'u1');
    expect(pages.create).toHaveBeenLastCalledWith(
      expect.objectContaining({ title: 'About (copy)', slug: 'about-copy', locale: 'en' }),
      TX,
    );
  });

  it('makes a page the home, an English one through its Arabic page', async () => {
    pages.findById.mockResolvedValue(row({ homeOf: [{ id: 'site' }] }));
    expect(await service.makeHome('p1')).toMatchObject({ isHome: true });
    expect(settings.saveHome).toHaveBeenLastCalledWith('p1');
    const arabic = { id: 'a1', locale: 'ar', slug: 'x', title: 'x', status: 'published' as const };
    pages.findById.mockResolvedValue(
      row({
        ...{ id: 'e1', locale: 'en', translationOfId: 'a1' },
        translationOf: { ...arabic, homeOf: [{ id: 'site' }] },
      }),
    );
    const english = await service.makeHome('e1');
    expect(settings.saveHome).toHaveBeenLastCalledWith('a1');
    expect(english).toMatchObject({ isHome: true, translationOf: arabic });
    pages.findById.mockResolvedValue(row({ locale: 'en' }));
    settings.saveHome.mockClear();
    await expect(service.makeHome('e2')).rejects.toMatchObject({
      items: [expect.objectContaining({ code: 'CMS_HOME_NOT_ARABIC' })],
    });
    expect(settings.saveHome).not.toHaveBeenCalled();
  });

  it('refuses a save from an older version, before and during it', async () => {
    pages.findById.mockResolvedValue(row({ version: 3 }));
    await expect(service.update('p1', { version: 2, title: 'x' }, 'u1')).rejects.toMatchObject({
      items: [expect.objectContaining({ code: 'CMS_EDIT_CONFLICT', meta: { version: 3 } })],
    });
    pages.updateIfVersion.mockResolvedValue(false);
    await expect(service.update('p1', { version: 3, title: 'x' }, 'u1')).rejects.toMatchObject({
      items: [expect.objectContaining({ code: 'CMS_EDIT_CONFLICT', meta: { version: 4 } })],
    });
  });

  it('keeps the version before a save, and a published page’s old address', async () => {
    const before = row({
      version: 2,
      slug: 'old',
      status: 'published',
      publishedAt: NOW,
      updatedById: 'u0',
    });
    pages.findById.mockResolvedValue(before);
    await service.update('p1', { version: 2, slug: 'new' }, 'u1');
    expect(pages.updateIfVersion).toHaveBeenCalledWith(
      'p1',
      2,
      expect.objectContaining({ slug: 'new', version: 3, updatedById: 'u1' }),
      TX,
    );
    const [revision, db] = content.addRevision.mock.calls[0] as [object, unknown];
    expect(revision).toMatchObject({
      kind: 'page',
      entryId: 'p1',
      version: 2,
      authorId: 'u0',
      snapshot: { slug: 'old' },
    });
    expect(db).toBe(TX);
    expect(content.pruneRevisions).toHaveBeenCalledWith('page', 'p1', 30, TX);
    expect(content.keepOldSlug).toHaveBeenCalledWith('page', 'ar', 'old', 'p1', TX);
  });

  it('tells search engines of a page visitors see, and of nothing else', async () => {
    pages.findById.mockResolvedValue(
      row({ slug: 'من-نحن', status: 'published', publishedAt: new Date(0) }),
    );
    await service.archive('p1');
    expect(jobs.enqueue).toHaveBeenCalledWith(expect.objectContaining({ name: 'cms-indexnow' }), {
      urls: [`https://acme.sa/${encodeURIComponent('من-نحن')}`],
    });
    jobs.enqueue.mockClear();
    pages.findById.mockResolvedValue(row({ status: 'draft', publishedAt: null }));
    await service.unpublish('p1');
    expect(jobs.enqueue).not.toHaveBeenCalled();
    // A queue that is down loses the news, never the change.
    pages.findById.mockResolvedValue(row({ status: 'published', publishedAt: new Date(0) }));
    jobs.enqueue.mockRejectedValue(new Error('redis down'));
    await expect(service.publish('p1', {})).resolves.toMatchObject({ id: 'p1' });
  });

  it('publishes now, at a time given, or keeps the date it had', async () => {
    await service.publish('p1', {});
    expect(pages.setStatus).toHaveBeenLastCalledWith('p1', {
      status: 'published',
      publishedAt: NOW,
    });
    await service.publish('p1', { publishedAt: '2027-01-01T00:00:00Z' });
    expect(pages.setStatus).toHaveBeenLastCalledWith('p1', {
      status: 'published',
      publishedAt: new Date('2027-01-01T00:00:00Z'),
    });
    pages.findById.mockResolvedValue(row({ publishedAt: new Date(0) }));
    await service.unpublish('p1');
    expect(pages.setStatus).toHaveBeenLastCalledWith('p1', {
      status: 'draft',
      publishedAt: new Date(0),
    });
    await service.archive('p1');
    expect(pages.setStatus).toHaveBeenLastCalledWith('p1', {
      status: 'archived',
      publishedAt: new Date(0),
    });
  });

  it('deletes a page with its history, and answers 404 for none', async () => {
    await service.remove('p1');
    expect(content.deleteRevisions).toHaveBeenCalledWith('page', 'p1', TX);
    expect(pages.delete).toHaveBeenCalledWith('p1', TX);
    pages.findById.mockResolvedValue(null);
    await expect(service.get('p9')).rejects.toMatchObject({ status: 404 });
  });

  it('gives a preview link on the site', async () => {
    const link = await service.preview('p1');
    expect(link.url).toMatch(/^https:\/\/acme\.sa\/preview\?token=/);
  });
});
