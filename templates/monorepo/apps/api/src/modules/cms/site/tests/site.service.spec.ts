import { MemoryStorageDriver } from '@rawasi/storage';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MediaUrls } from '../../common/media-urls';
import { PreviewTokens } from '../../common/preview-tokens';
import { mediaRow, NOW, pageRow, testEnv, type Mocked } from '../../common/tests/fixtures';
import type { ICmsLinksService } from '../../links/interfaces/links.service.interface';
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
  const forms = { shown: vi.fn() };
  let storage: MemoryStorageDriver;
  let previews: PreviewTokens;
  let service: CmsSiteService;
  const links = { visitorLinks: vi.fn<ICmsLinksService['visitorLinks']>() };

  beforeEach(() => {
    // Every page open, in the language it was linked in.
    const same = (href: string) => href;
    links.visitorLinks.mockReset().mockResolvedValue({ shown: same, translated: same });
    repo = {
      settings: vi.fn().mockResolvedValue(null),
      options: vi.fn().mockResolvedValue(null),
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
      pages: vi.fn().mockResolvedValue([]),
      feed: vi.fn().mockResolvedValue([]),
      sharedBlocks: vi.fn().mockResolvedValue(new Map()),
      media: vi.fn().mockResolvedValue([mediaRow()]),
      mediaByKey: vi.fn().mockResolvedValue(null),
    };
    forms.shown.mockReset().mockResolvedValue([]);
    storage = new MemoryStorageDriver();
    const env = testEnv();
    previews = new PreviewTokens(env, () => NOW);
    service = new CmsSiteService(
      repo as unknown as ICmsSiteRepository,
      links,
      forms,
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

  it('leads nowhere that is not open, and to the page in the visitor’s language', async () => {
    const under = (label: string, href: string) => ({ label, href });
    repo.menus.mockResolvedValue([
      {
        ...{ id: 'x', key: 'header', locale: 'en', updatedAt: NOW },
        items: [
          { ...under('Blog', '/en/blog'), children: [under('About', '/en/about')] },
          { ...under('Offers', '/en/offers'), children: [under('Old', '/en/draft')] },
          under('Draft', '/en/draft'),
        ],
      },
    ]);
    const label = { ar: 'ابدأ', en: 'Start' };
    const button = (href: string) => ({ kind: 'button', button: { label, href } });
    repo.settings.mockResolvedValue({
      ...{ name: { ar: 'رواسي' }, social: {}, logo: null },
      look: {
        header: {
          button: { label, href: '/من-نحن' },
          notice: { text: { ar: 'خصم' }, href: '/draft' },
        },
        footer: {
          rows: [
            {
              ...{ layout: '1', ground: 'inherit', space: 'normal' },
              cells: [{ phoneHidden: false, items: [button('/draft'), button('/من-نحن')] }],
            },
          ],
        },
      },
    });
    const closed = ['/en/blog', '/en/draft', '/en/offers', '/draft'];
    const shown = (href: string) => (closed.includes(href) ? null : href);
    links.visitorLinks.mockResolvedValue({
      shown,
      translated: (href) => (href === '/من-نحن' ? '/en/about' : shown(href)),
    });
    const { menus, look } = await service.details('en');
    // A closed page with others under it is their title; one with nothing left is not there.
    expect(menus.header).toEqual([
      { label: 'Blog', href: '', children: [{ label: 'About', href: '/en/about' }] },
    ]);
    expect(look.header.button).toEqual({ label: 'Start', href: '/en/about' });
    expect(look.header.notice).toEqual({ text: 'خصم', href: null });
    expect(look.footer.rows[0]!.cells[0]!.items.map((i) => i.button?.href)).toEqual([
      undefined,
      '/en/about',
    ]);
    expect(links.visitorLinks).toHaveBeenCalledExactlyOnceWith(
      [
        ...['/en/blog', '/en/about', '/en/offers', '/en/draft', '/en/draft'],
        ...['/من-نحن', '/draft', '/draft', '/من-نحن'],
      ],
      'en',
    );
  });

  it('gives the options’ words in the language asked, none where only Arabic is written', async () => {
    repo.settings.mockResolvedValue({
      ...{ name: { ar: 'رواسي' }, social: {}, logo: null },
      options: {
        pages: [{ key: 'blog', enabled: false, title: { ar: 'أخبارنا', en: 'News' }, intro: null }],
        buttons: { whatsapp: { enabled: false, label: { ar: 'راسلنا' }, message: null } },
        closed: { enabled: true, title: { ar: 'نعود قريبًا' }, text: null },
      },
    });
    const { options } = await service.details('en');
    expect(options.pages).toEqual([
      { key: 'blog', enabled: false, title: 'News', intro: null },
      { key: 'contact', enabled: true, title: null, intro: null },
      { key: 'search', enabled: true, title: null, intro: null },
    ]);
    expect(options.whatsapp).toEqual({ enabled: false, label: null, message: null });
    expect(options.closed).toEqual({ enabled: true, title: null, text: null });
  });

  it('keeps a closed blog out of everything visitors read', async () => {
    repo.options.mockResolvedValue({ pages: [{ key: 'blog', enabled: false }] });
    const list = { locale: 'ar' as const, page: 1, limit: 20 };
    await expect(service.post('ar', 'x')).rejects.toMatchObject({ status: 404 });
    expect((await service.posts(list)).data).toEqual([]);
    expect(await service.categories('ar')).toEqual([]);
    expect(await service.feed('ar')).toEqual([]);
    expect(await service.home('ar')).toEqual({ page: null, featured: [], latest: [] });
    expect(repo.posts).not.toHaveBeenCalled();
    await service.search({ ...list, q: 'إطلاق' });
    expect(repo.search).toHaveBeenCalledWith(expect.objectContaining({ posts: false }));
    const address = { locale: 'ar', slug: 'a', updatedAt: NOW };
    const entry = { ...address, id: 'x', translationOfId: null, coverId: null, mediaIds: [] };
    repo.sitemap.mockResolvedValue({ pages: [entry], posts: [entry], categories: [address] });
    expect(new Set((await service.sitemap()).map((e) => e.kind))).toEqual(new Set(['page']));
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
    expect(shown.alternates).toEqual([{ locale: 'en', slug: 'about', path: '/en/about' }]);
    expect(repo.media).toHaveBeenCalledWith(['m1']);
  });

  it('hides what is not live, and says where a moved one went', async () => {
    repo.page.mockResolvedValue(page({ status: 'published', publishedAt: new Date('2099-01-01') }));
    await expect(service.page('ar', 'x')).rejects.toMatchObject({
      items: [expect.objectContaining({ code: 'NOT_FOUND' })],
    });
    repo.page.mockResolvedValue(null);
    repo.movedTo.mockResolvedValue({ slug: 'new-slug', folder: 'services' });
    await expect(service.page('ar', 'old')).rejects.toMatchObject({
      items: [
        expect.objectContaining({
          code: 'CMS_MOVED',
          meta: { slug: 'new-slug', path: '/services/new-slug' },
        }),
      ],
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
      { locale: 'en', slug: 'about-us', path: '/en/about-us' },
    ]);
    expect(map.find((e) => e.slug === 'about-us')!.alternates).toEqual([
      { locale: 'ar', slug: 'about', path: '/about' },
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
