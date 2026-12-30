import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Prisma } from '../../../../generated/prisma';
import { NOW, type Mocked } from '../../common/tests/fixtures';
import type { LinkTargetDto } from '../dto/link.dto';
import type {
  ICmsLinksRepository,
  LinkEntryRow,
  LinkSettingsRow,
} from '../interfaces/links.repository.interface';
import { CmsLinksService } from '../links.service';

const past = new Date('2026-01-01T00:00:00Z');
const entry = (over: Partial<LinkEntryRow> = {}): LinkEntryRow => ({
  ...{ id: 'p1', locale: 'ar', slug: 'من-نحن', title: 'من نحن' },
  ...{ status: 'published' as const, publishedAt: past },
  ...over,
});
const settings = (over: Partial<LinkSettingsRow> = {}): LinkSettingsRow => ({
  ...{ options: {}, look: {}, tracking: {}, homePageId: null },
  ...{ email: null, phone: null, whatsapp: null },
  ...over,
});
const blogClosed = { pages: [{ key: 'blog', enabled: false }] };
const json = (v: unknown) => v as Prisma.JsonValue;

describe('CmsLinksService', () => {
  let repo: Mocked<ICmsLinksRepository>;
  let service: CmsLinksService;
  const states = (targets: LinkTargetDto[]) => targets.map((t) => [t.path, t.kind, t.state]);

  beforeEach(() => {
    repo = {
      settings: vi.fn().mockResolvedValue(settings()),
      menus: vi.fn().mockResolvedValue([]),
      at: vi.fn().mockResolvedValue({ pages: [], posts: [], categories: [], old: [] }),
      translations: vi.fn().mockResolvedValue([]),
      redirectsFrom: vi.fn().mockResolvedValue([]),
      redirectsTo: vi.fn().mockResolvedValue([]),
      counts: vi.fn().mockResolvedValue({ pages: 0, posts: 0, categories: 0 }),
      pages: vi.fn().mockResolvedValue([]),
      posts: vi.fn().mockResolvedValue([]),
      categories: vi.fn().mockResolvedValue([]),
      entry: vi.fn().mockResolvedValue(null),
      linkingCount: vi.fn().mockResolvedValue(0),
      linkingTo: vi.fn().mockResolvedValue([]),
      published: vi.fn().mockResolvedValue([]),
    };
    service = new CmsLinksService(repo as unknown as ICmsLinksRepository, () => NOW);
  });

  it('says what each link of the site opens, and whether visitors find it', async () => {
    repo.settings.mockResolvedValue(settings({ whatsapp: '+966500000000' }));
    repo.at.mockResolvedValue({
      pages: [entry(), entry({ id: 'p2', slug: 'draft', title: 'مسودة', status: 'draft' })],
      posts: [entry({ id: 's1', slug: 'later', publishedAt: new Date('2099-01-01') })],
      categories: [{ id: 'c1', locale: 'ar', slug: 'news', name: 'أخبار' }],
      old: [{ kind: 'page', locale: 'ar', slug: 'about-us', entry: entry() }],
    });
    repo.redirectsFrom.mockResolvedValue([{ id: 'r1', fromPath: '/Old', toPath: '/x' }]);
    const targets = await service.targetsOf([
      ...['/', '/من-نحن', '/%D9%85%D9%86-%D9%86%D8%AD%D9%86/?x=1#y', '/about-us', '/draft'],
      ...['/blog/later', '/blog/category/news', '/gone', '/Old', '/whatsapp', '/call'],
      ...['/rss.xml', '#here', 'https://example.com', 'mailto:a@b.sa'],
    ]);
    expect(states(targets)).toEqual([
      ['/', 'own', 'open'],
      ['/من-نحن', 'page', 'open'],
      ['/about-us', 'page', 'open'],
      ['/draft', 'page', 'draft'],
      ['/blog/later', 'post', 'scheduled'],
      ['/blog/category/news', 'category', 'open'],
      ['/gone', 'page', 'missing'],
      ['/Old', 'page', 'open'],
      ['/whatsapp', 'contact', 'open'],
      ['/call', 'contact', 'missing'],
      ['/rss.xml', 'site', 'open'],
    ]);
    // An old address is said by the page it leads to.
    expect(targets[2]).toMatchObject({ title: 'من نحن', id: 'p1' });
    expect(repo.at).toHaveBeenCalledOnce();
  });

  it('asks nothing for a body without links to the site', async () => {
    expect(await service.targetsOf(['https://a.sa', '#x'])).toEqual([]);
    expect(repo.settings).not.toHaveBeenCalled();
  });

  it('closes the blog’s posts and categories with it', async () => {
    repo.settings.mockResolvedValue(settings({ options: blogClosed }));
    repo.at.mockResolvedValue({
      pages: [],
      posts: [entry({ slug: 'a' })],
      categories: [{ id: 'c1', locale: 'ar', slug: 'news', name: 'أخبار' }],
      old: [],
    });
    const targets = await service.targetsOf(['/blog', '/blog/a', '/blog/category/news']);
    expect(targets.map((t) => t.state)).toEqual(['closed', 'closed', 'closed']);
  });

  it('gives what to link to: the site’s own pages first, by the names chosen for them', async () => {
    const named = { key: 'blog', enabled: true, title: { ar: 'أخبارنا', en: 'News' }, intro: null };
    repo.settings.mockResolvedValue(settings({ options: json({ pages: [named] }) }));
    repo.counts.mockResolvedValue({ pages: 30, posts: 0, categories: 0 });
    repo.pages.mockResolvedValue([entry()]);
    const first = await service.lookup({ page: 1, limit: 15, locale: 'ar' });
    expect(first.data.map((t) => t.path)).toEqual(['/', '/blog', '/contact', '/search', '/من-نحن']);
    expect(first.data[1]!.title).toBe('أخبارنا');
    expect(first.meta).toMatchObject({ total: 34, totalPages: 3 });
    expect(repo.pages).toHaveBeenCalledWith({
      ...{ locale: 'ar', search: undefined, skip: 0, take: 11 },
    });
    // The page after goes on where that one stopped.
    await service.lookup({ page: 2, limit: 15, locale: 'ar' });
    expect(repo.pages).toHaveBeenLastCalledWith(expect.objectContaining({ skip: 11, take: 15 }));
    const found = await service.lookup({ page: 1, limit: 15, locale: 'en', search: 'new' });
    expect(found.data.map((t) => [t.path, t.title])).toContainEqual(['/en/blog', 'News']);
  });

  it('never offers what a closed blog holds', async () => {
    repo.settings.mockResolvedValue(settings({ options: blogClosed }));
    repo.counts.mockResolvedValue({ pages: 0, posts: 9, categories: 3 });
    const { data, meta } = await service.lookup({ page: 1, limit: 15, locale: 'ar' });
    expect(data.map((t) => t.path)).toEqual(['/', '/contact', '/search']);
    expect(meta.total).toBe(3);
    expect(repo.posts).not.toHaveBeenCalled();
  });

  it('answers for one address, and refuses what is not one', async () => {
    expect(await service.target('/contact/')).toMatchObject({ path: '/contact', state: 'open' });
    await expect(service.target('https://example.com')).rejects.toMatchObject({
      status: 400,
      items: [expect.objectContaining({ code: 'VALIDATION_ERROR', field: 'path' })],
    });
  });

  it('finds what leads to a page: home, menus, buttons, redirects, then pages and posts', async () => {
    repo.entry.mockResolvedValue({
      ...{ id: 'p1', locale: 'ar', slug: 'من-نحن', oldSlugs: ['about-us'], isHome: true },
    });
    repo.menus.mockResolvedValue([
      {
        key: 'header',
        locale: 'ar',
        items: json([
          { label: 'أعمالنا', href: '/work', children: [{ label: 'عنّا', href: '/من-نحن#team' }] },
        ]),
      },
    ]);
    repo.settings.mockResolvedValue(
      settings({
        look: json({ header: { button: { label: { ar: 'تعرّف علينا' }, href: '/about-us' } } }),
        tracking: json({ consent: { mode: 'ask', link: '/من-نحن' } }),
      }),
    );
    repo.redirectsTo.mockResolvedValue([{ id: 'r1', fromPath: '/us', toPath: '/من-نحن' }]);
    repo.linkingCount.mockResolvedValueOnce(2).mockResolvedValueOnce(5);
    repo.linkingTo.mockResolvedValue([{ id: 'x', title: 'الرئيسية', locale: 'ar' }]);
    const { data, meta } = await service.sources({ path: '/من-نحن', page: 1, limit: 6 });
    expect(data.map((s) => [s.kind, s.title, s.place])).toEqual([
      ['home', null, null],
      ['menu', 'عنّا', 'header'],
      ['look', 'تعرّف علينا', 'header'],
      ['consent', null, null],
      ['redirect', '/us', null],
      ['page', 'الرئيسية', null],
    ]);
    expect(meta.total).toBe(12);
    // By every address it has or had, the home page's too, and never itself.
    const paths = ['/من-نحن', '/about-us', 'page:ar/من-نحن', 'page:ar/about-us', '/'];
    expect(repo.linkingCount).toHaveBeenCalledWith('page', paths, 'p1');
    expect(repo.redirectsTo).toHaveBeenCalledWith(['/من-نحن', '/من-نحن', '/about-us', '/']);
    expect(repo.linkingTo).toHaveBeenCalledExactlyOnceWith({
      ...{ kind: 'page', paths, exceptId: 'p1', skip: 0, take: 1 },
    });
  });

  it('finds what leads to a page in a folder, whatever folder the link says', async () => {
    repo.entry.mockResolvedValue({
      ...{ id: 'p1', locale: 'ar', slug: 'web', oldSlugs: [], isHome: false },
    });
    repo.menus.mockResolvedValue([
      {
        key: 'header',
        locale: 'ar',
        items: json([
          { label: 'المواقع', href: '/services/web' },
          { label: 'من قبل', href: '/work/web#top' },
          { label: 'غيرها', href: '/en/services/web' },
        ]),
      },
    ]);
    repo.redirectsTo.mockResolvedValue([
      { id: 'r1', fromPath: '/sites', toPath: '/work/web?x=1' },
      { id: 'r2', fromPath: '/other', toPath: '/web-design' },
    ]);
    const { data } = await service.sources({ path: '/services/web', page: 1, limit: 20 });
    expect(data.map((s) => s.title)).toEqual(['المواقع', 'من قبل', '/sites']);
    expect(repo.linkingCount).toHaveBeenCalledWith(
      'page',
      ['/services/web', '/web', 'page:ar/web'],
      'p1',
    );
  });

  it('counts a link to the home page as one to the page it shows', async () => {
    repo.entry.mockResolvedValue({
      ...{ id: 'p1', locale: 'ar', slug: 'welcome', oldSlugs: [], isHome: true },
    });
    repo.menus.mockResolvedValue([
      { key: 'header', locale: 'ar', items: json([{ label: 'الرئيسية', href: '/' }]) },
    ]);
    const { data } = await service.sources({ path: '/welcome', page: 1, limit: 20 });
    expect(data.map((s) => s.kind)).toEqual(['home', 'menu']);
  });

  it('lists the links that open nothing, the most met first, with where they are', async () => {
    repo.menus.mockResolvedValue([
      {
        key: 'footer',
        locale: 'ar',
        items: json([
          { label: 'الخصوصية', href: '/privacy' },
          { label: 'زرنا', href: 'https://maps.google.com' },
        ]),
      },
    ]);
    repo.published.mockResolvedValue([
      { kind: 'page', id: 'a', title: 'أ', locale: 'ar', links: ['/gone', '/privacy', '/contact'] },
      { kind: 'post', id: 'b', title: 'ب', locale: 'ar', links: ['/privacy'] },
    ]);
    repo.redirectsTo.mockResolvedValue([{ id: 'r1', fromPath: '/old', toPath: '/gone' }]);
    const { data, meta } = await service.broken({ page: 1, limit: 20 });
    expect(data.map((b) => [b.target.path, b.target.state, b.sourcesCount])).toEqual([
      ['/privacy', 'missing', 3],
      ['/gone', 'missing', 2],
    ]);
    expect(data[0]!.sources.map((s) => [s.kind, s.title])).toEqual([
      ['menu', 'الخصوصية'],
      ['page', 'أ'],
      ['post', 'ب'],
    ]);
    expect(meta.total).toBe(2);
    const second = await service.broken({ page: 2, limit: 1 });
    expect(second.data.map((b) => b.target.path)).toEqual(['/gone']);
  });

  it('does not nag about a page closed on purpose where the site hides its links by itself', async () => {
    repo.settings.mockResolvedValue(
      settings({
        options: blogClosed,
        look: json({ header: { button: { label: { ar: 'اقرأ' }, href: '/blog' } } }),
      }),
    );
    const items = json([{ label: 'المدونة', href: '/blog' }]);
    repo.menus.mockResolvedValue([{ key: 'header', locale: 'ar', items }]);
    expect((await service.broken({ page: 1, limit: 20 })).data).toEqual([]);
    // A page's own link to it is there to be met.
    repo.published.mockResolvedValue([
      { kind: 'page', id: 'a', title: 'أ', locale: 'ar', links: ['/blog'] },
    ]);
    const { data } = await service.broken({ page: 1, limit: 20 });
    expect(data.map((b) => [b.target.state, b.sourcesCount, b.sources[0]!.kind])).toEqual([
      ['closed', 1, 'page'],
    ]);
  });

  it('gives a visitor the page in their language, and nothing for one that is not open', async () => {
    repo.at.mockResolvedValue({
      ...{ posts: [], categories: [], old: [] },
      pages: [
        entry(),
        entry({ id: 'p2', slug: 'draft', status: 'draft', publishedAt: null }),
        entry({ id: 'p3', slug: 'alone' }),
      ],
    });
    const twin = { kind: 'page', status: 'published', publishedAt: past };
    repo.translations.mockResolvedValue([
      { ...twin, of: 'p1', slug: 'about', folder: 'company' },
      { ...twin, of: 'p3', slug: 'soon', publishedAt: new Date('2099-01-01') },
    ]);
    const hrefs = [
      ...['/من-نحن?ref=menu#team', '/draft', '/alone', '/contact', '/blog/tag/x', '/gone'],
      ...['/whatsapp', 'https://example.com', '#top'],
    ];
    const links = await service.visitorLinks(hrefs, 'en');
    expect(hrefs.map(links.translated)).toEqual([
      ...['/en/company/about?ref=menu#team', null, '/alone', '/en/contact', '/blog/tag/x', '/gone'],
      ...[null, 'https://example.com', '#top'],
    ]);
    expect(hrefs.map(links.shown)).toEqual([
      ...['/من-نحن?ref=menu#team', null, '/alone', '/contact', '/blog/tag/x', '/gone'],
      ...[null, 'https://example.com', '#top'],
    ]);
    expect(repo.translations).toHaveBeenCalledWith(
      ['p1', 'p2', 'p3'].map((id) => ({ kind: 'page', id })),
      'en',
    );
    // In its own language there is nothing to translate.
    repo.translations.mockClear();
    await service.visitorLinks(hrefs, 'ar');
    expect(repo.translations).not.toHaveBeenCalled();
  });
});
