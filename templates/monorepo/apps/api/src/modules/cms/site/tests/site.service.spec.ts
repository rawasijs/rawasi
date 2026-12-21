import { MemoryStorageDriver } from '@rawasi/storage';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MediaUrls } from '../../common/media-urls';
import { PreviewTokens } from '../../common/preview-tokens';
import { mediaRow, NOW, pageRow, testEnv, type Mocked } from '../../common/tests/fixtures';
import type { ICmsSiteRepository, PublicPageRow } from '../interfaces/site.repository.interface';
import { CmsSiteService } from '../site.service';

const past = new Date('2026-01-01T00:00:00Z');
const live = { status: 'published' as const, publishedAt: past };
const page = (over: Partial<PublicPageRow> = {}): PublicPageRow => ({
  ...pageRow({ ...live, blocks: [{ type: 'image', mediaId: 'm1' }] }),
  cover: null,
  translationOf: null,
  translations: [],
  ...over,
});

describe('CmsSiteService', () => {
  let repo: Mocked<ICmsSiteRepository>;
  let storage: MemoryStorageDriver;
  let previews: PreviewTokens;
  let service: CmsSiteService;

  beforeEach(() => {
    repo = {
      settings: vi.fn().mockResolvedValue(null),
      menus: vi.fn().mockResolvedValue([]),
      homePage: vi.fn().mockResolvedValue(null),
      page: vi.fn().mockResolvedValue(page()),
      pageById: vi.fn().mockResolvedValue(null),
      post: vi.fn().mockResolvedValue(null),
      postById: vi.fn().mockResolvedValue(null),
      movedTo: vi.fn().mockResolvedValue(null),
      posts: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
      related: vi.fn().mockResolvedValue([]),
      categories: vi.fn().mockResolvedValue([]),
      search: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
      sitemap: vi.fn(),
      feed: vi.fn().mockResolvedValue([]),
      media: vi.fn().mockResolvedValue([mediaRow()]),
      mediaByKey: vi.fn().mockResolvedValue(null),
    };
    storage = new MemoryStorageDriver();
    const env = testEnv();
    previews = new PreviewTokens(env, () => NOW);
    service = new CmsSiteService(
      repo as unknown as ICmsSiteRepository,
      storage,
      new MediaUrls(env),
      previews,
      env,
      () => NOW,
    );
  });

  it('names the site after the app before its settings are saved', async () => {
    expect((await service.details('ar')).name).toBe('التطبيق');
  });

  it('gives the site’s details in the language asked, English falling back to Arabic', async () => {
    repo.settings.mockResolvedValue({
      id: 'site',
      name: { ar: 'رواسي', en: 'Rawasi' },
      tagline: { ar: 'سطر' },
      description: null,
      address: null,
      logoId: null,
      logo: null,
      homePageId: null,
      email: 'info@acme.sa',
      phone: null,
      whatsapp: null,
      social: {},
      updatedAt: NOW,
    });
    repo.menus.mockResolvedValue([
      {
        id: 'x',
        key: 'header',
        locale: 'en',
        items: [{ label: 'Home', href: '/en' }],
        updatedAt: NOW,
      },
    ]);
    expect(await service.details('en')).toMatchObject({
      name: 'Rawasi',
      tagline: 'سطر',
      email: 'info@acme.sa',
      menus: { header: [{ label: 'Home', href: '/en' }], footer: [] },
    });
  });

  it('shows a live page with its images and its live other languages', async () => {
    repo.page.mockResolvedValue(
      page({
        translations: [
          { locale: 'en', slug: 'about', ...live },
          { locale: 'en', slug: 'draft', status: 'draft', publishedAt: null },
        ],
      }),
    );
    const shown = await service.page('ar', 'من-نحن');
    expect(shown.isHome).toBe(false);
    expect(shown.media.map((m) => m.id)).toEqual(['m1']);
    expect(shown.alternates).toEqual([{ locale: 'en', slug: 'about' }]);
    expect(repo.media).toHaveBeenCalledWith(['m1']);
  });

  it('hides what is not live, and says where a moved one went', async () => {
    repo.page.mockResolvedValue(page({ status: 'published', publishedAt: new Date('2099-01-01') }));
    await expect(service.page('ar', 'x')).rejects.toMatchObject({
      items: [expect.objectContaining({ code: 'NOT_FOUND' })],
    });
    repo.page.mockResolvedValue(null);
    repo.movedTo.mockResolvedValue('new-slug');
    await expect(service.page('ar', 'old')).rejects.toMatchObject({
      items: [expect.objectContaining({ code: 'CMS_MOVED', meta: { slug: 'new-slug' } })],
    });
  });

  it('searches with the spelling normalized, nothing for an empty key', async () => {
    await service.search({ q: 'الإطلاق', locale: 'ar', page: 1, limit: 20 });
    expect(repo.search).toHaveBeenCalledWith(
      expect.objectContaining({ key: 'الاطلاق', locale: 'ar', now: NOW }),
    );
    repo.search.mockClear();
    expect((await service.search({ q: '؟؟', locale: 'ar', page: 1, limit: 20 })).meta.total).toBe(
      0,
    );
    expect(repo.search).not.toHaveBeenCalled();
  });

  it('maps translations to each other in the sitemap, with the pictures each shows', async () => {
    const row = (id: string, locale: string, slug: string) => ({
      id,
      locale,
      slug,
      updatedAt: NOW,
      translationOfId: null,
      coverId: null,
      mediaIds: [],
    });
    repo.sitemap.mockResolvedValue({
      pages: [
        {
          id: 'a',
          locale: 'ar',
          slug: 'about',
          updatedAt: NOW,
          translationOfId: null,
          coverId: 'm1',
          mediaIds: ['m1', 'gone'],
        },
        { ...row('b', 'en', 'about-us'), translationOfId: 'a' },
        row('c', 'ar', 'alone'),
      ],
      posts: [],
      categories: [{ locale: 'ar', slug: 'news', updatedAt: NOW }],
    });
    const map = await service.sitemap();
    expect(map.find((e) => e.slug === 'about')!.alternates).toEqual([
      { locale: 'en', slug: 'about-us' },
    ]);
    expect(map.find((e) => e.slug === 'about-us')!.alternates).toEqual([
      { locale: 'ar', slug: 'about' },
    ]);
    expect(map.find((e) => e.slug === 'alone')!.alternates).toEqual([]);
    expect(map.find((e) => e.slug === 'about')!.images).toEqual([
      expect.stringMatching(/^https?:\/\/.+m1/) as string,
    ]);
    expect(map.find((e) => e.kind === 'category')).toMatchObject({ slug: 'news' });
  });

  it('shows a draft through a preview link, and nothing through a wrong one', async () => {
    repo.pageById.mockResolvedValue(page({ status: 'draft', publishedAt: null }));
    const { token } = await previews.sign('page', 'p1');
    expect(await service.preview(token)).toMatchObject({
      kind: 'page',
      page: { id: 'p1', publishedAt: null },
      post: null,
    });
    await expect(service.preview('nope')).rejects.toMatchObject({
      items: [expect.objectContaining({ code: 'CMS_PREVIEW_INVALID' })],
    });
  });

  it('serves only the library’s files', async () => {
    expect(await service.file('cms/2026/12/m1.png')).toBeNull();
    repo.mediaByKey.mockResolvedValue(mediaRow());
    expect(await service.file('cms/2026/12/m1.png')).toBeNull();
    await storage.put('cms/2026/12/m1.png', new Uint8Array([1, 2]), { contentType: 'image/png' });
    expect(await service.file('cms/2026/12/m1.png')).toMatchObject({
      mime: 'image/png',
      name: 'logo.png',
      body: new Uint8Array([1, 2]),
    });
  });

  it('feeds posts with their bodies as HTML, images from the library', async () => {
    repo.feed.mockResolvedValue([
      {
        ...pageRow({ ...live, blocks: [{ type: 'image', mediaId: 'm1' }] }),
        categoryId: null,
        tags: [],
        featured: false,
        authorId: null,
        readingMinutes: 1,
        category: { name: 'أخبار' },
      },
    ]);
    const [item] = await service.feed('ar');
    expect(item).toMatchObject({ category: 'أخبار', publishedAt: past });
    expect(item!.contentHtml).toContain('src="https://cdn.acme.sa/media/cms/2026/12/m1.png"');
  });
});
