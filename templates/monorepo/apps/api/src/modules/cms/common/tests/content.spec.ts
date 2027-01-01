import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_SECTION_STYLE } from '@rawasi/cms';
import { LocalDiskDriver, MemoryStorageDriver } from '@rawasi/storage';
import { S3StorageDriver } from '@rawasi/storage/s3';
import type { AppError } from '@rawasi/nest-common';
import { uploadedName } from '../../media/media.service';
import { redirectPath, redirectTarget } from '../../redirects/redirect-paths';
import {
  checkBlocks,
  checkMenu,
  cleanTags,
  derivedOf,
  folderOf,
  linksIn,
  searchKey,
  sitePath,
  slugOf,
} from '../content';
import { MediaUrls } from '../media-urls';
import { PreviewTokens } from '../preview-tokens';
import { storageDriver } from '../storage';
import { contentRepo, entriesWith, mediaRow, NOW, testEnv } from './fixtures';

const items = (e: unknown) => (e as AppError).items;
const thrown = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return e;
  }
  throw new Error('did not throw');
};

describe('content rules', () => {
  it('reports each wrong block as a coded error with its field', () => {
    expect(checkBlocks([{ type: 'paragraph', text: ' x ' }])).toEqual([
      { type: 'paragraph', text: 'x' },
    ]);
    expect(items(thrown(() => checkBlocks([{ type: 'paragraph' }, { type: 'nope' }])))).toEqual([
      expect.objectContaining({
        code: 'CMS_BLOCK_INVALID',
        field: 'blocks.0.text',
        meta: { reason: 'BLOCK_TEXT_REQUIRED' },
      }),
      expect.objectContaining({
        code: 'CMS_BLOCK_INVALID',
        field: 'blocks.1',
        meta: { reason: 'BLOCK_TYPE_UNKNOWN' },
      }),
    ]);
    expect(items(thrown(() => checkBlocks('x')))[0]).toMatchObject({ field: 'blocks' });
  });

  it('reports each wrong menu link with its field', () => {
    expect(checkMenu([{ label: 'أ', href: '/a' }])).toEqual([{ label: 'أ', href: '/a' }]);
    expect(items(thrown(() => checkMenu([{ label: 'أ', href: 'javascript:x' }])))[0]).toMatchObject(
      {
        code: 'CMS_MENU_INVALID',
        field: 'items.0.href',
      },
    );
  });

  it('makes a slug from the title, refuses a wrong one and the site’s own addresses', () => {
    expect(slugOf(undefined, 'من نحن', 'page')).toBe('من-نحن');
    expect(slugOf('blog', 'x', 'post')).toBe('blog');
    // The app may stand at /admin beside the site: a page there would never be seen.
    for (const own of ['blog', 'admin'])
      expect(items(thrown(() => slugOf(own, 'x', 'page')))[0]).toMatchObject({
        meta: { reason: 'reserved' },
      });
    expect(items(thrown(() => slugOf('A B', 'x', 'page')))[0]).toMatchObject({
      meta: { reason: 'format' },
    });
    expect(items(thrown(() => slugOf(undefined, '؟؟', 'page')))[0]).toMatchObject({
      meta: { reason: 'empty' },
    });
  });

  it('keeps a summary, search text, minutes and the pages it leads to beside the body', () => {
    const d = derivedOf('إطلاق', null, [{ type: 'paragraph', text: 'أهلًا **بكم**' }], ['رؤية']);
    expect(d).toEqual({
      excerpt: 'أهلًا بكم',
      searchText: 'اطلاق رويه اهلا بكم',
      readingMinutes: 1,
      links: [],
      uses: [],
    });
    const linked = derivedOf('t', null, [
      { type: 'paragraph', text: '[عنّا](/about) و[موقع](https://a.sa)' },
      { type: 'button', label: 'راسلنا', href: '/contact/?from=x' },
      { type: 'button', label: 'عنّا', href: '/about#team' },
    ]);
    expect(linked.links).toEqual(['/about', '/contact']);
    expect(derivedOf('t', ' ملخص ', []).excerpt).toBe('ملخص');
  });

  it('keeps the words of a section shown between dates out of the search and the summary', () => {
    const offer = (style: object) =>
      derivedOf('الصفحة', null, [
        {
          ...{ type: 'section', section: 'film', data: { title: 'خصم الربيع' } },
          style: { ...DEFAULT_SECTION_STYLE, ...style },
        },
      ]);
    expect(offer({}).searchText).toContain('الربيع');
    for (const style of [{ from: '2099-01-01T00:00:00Z' }, { to: '2099-01-01T00:00:00Z' }]) {
      expect(offer(style).searchText).not.toContain('الربيع');
      expect(offer(style).excerpt).not.toContain('الربيع');
    }
    expect(searchKey('الإطلاق')).toBe('الاطلاق');
  });

  it('knows the page in a folder by itself too: it may leave the folder', () => {
    expect(linksIn(['/services/web', '/en/services/web', '/about', '/blog/x'])).toEqual([
      ...['/services/web', 'page:ar/web', '/en/services/web', 'page:en/web'],
      ...['/about', '/blog/x'],
    ]);
  });

  it('takes a folder that is an address, and not one of the site’s own', () => {
    expect(folderOf('خدماتنا')).toBe('خدماتنا');
    expect(folderOf('')).toBeNull();
    expect(folderOf(null)).toBeNull();
    for (const [folder, reason] of [
      ['Our Services', 'format'],
      ['a/b', 'format'],
      ['blog', 'reserved'],
      ['en', 'reserved'],
    ] as const)
      expect(() => folderOf(folder)).toThrow(
        expect.objectContaining({
          items: [
            expect.objectContaining({
              ...{ code: 'CMS_SLUG_INVALID', field: 'folder', meta: { reason } },
            }),
          ],
        }) as Error,
      );
  });

  it('cleans tags and builds the site’s addresses', () => {
    expect(cleanTags([' Vision  2030 ', 'vision 2030', '', 'رؤية'])).toEqual([
      'vision 2030',
      'رؤية',
    ]);
    expect(sitePath('page', 'ar', 'من-نحن')).toBe(`/${encodeURIComponent('من-نحن')}`);
    expect(sitePath('page', 'en', 'web', 'services')).toBe('/en/services/web');
    expect(sitePath('post', 'en', 'hello')).toBe('/en/blog/hello');
    expect(sitePath('category', 'ar', 'news')).toBe('/blog/category/news');
  });

  it('reads redirect paths decoded, without query or trailing slash', () => {
    expect(redirectPath('/about/?x=1#top')).toBe('/about');
    expect(redirectPath('/%D9%82%D8%AF%D9%8A%D9%85')).toBe('/قديم');
    expect(redirectPath('/')).toBe('/');
    expect(redirectPath('/%')).toBe('/%');
    for (const bad of ['about', '//evil.example', '/a b', '/a\\b'])
      expect(redirectPath(bad)).toBeNull();
    expect(redirectTarget('/new/?x=1')).toBe('/new?x=1');
    expect(redirectTarget('https://example.com/x')).toBe('https://example.com/x');
    for (const bad of ['javascript:x', 'mailto:a@b.c', '#top', '//x'])
      expect(redirectTarget(bad)).toBeNull();
  });

  it('reads an uploaded file’s Arabic name back from Latin-1', () => {
    const garbled = Buffer.from('صورة.png', 'utf8').toString('latin1');
    expect(uploadedName(garbled)).toBe('صورة.png');
    expect(uploadedName('plain.png')).toBe('plain.png');
    expect(uploadedName('café.png')).toBe('café.png');
  });

  it('addresses files under MEDIA_BASE_URL', () => {
    const urls = new MediaUrls(testEnv());
    expect(urls.url('cms/2026/12/a b.png')).toBe('https://cdn.acme.sa/media/cms/2026/12/a%20b.png');
    expect(urls.ref(mediaRow())).toMatchObject({
      id: 'm1',
      url: 'https://cdn.acme.sa/media/cms/2026/12/m1.png',
      alt: 'الشعار',
    });
    expect(urls.refOrNull(null)).toBeNull();
  });

  it('keeps files where STORAGE_DRIVER says', () => {
    expect(storageDriver(testEnv({ STORAGE_DRIVER: 'memory' }))).toBeInstanceOf(
      MemoryStorageDriver,
    );
    expect(storageDriver(testEnv())).toBeInstanceOf(LocalDiskDriver);
    expect(
      storageDriver(
        testEnv({ STORAGE_DRIVER: 's3', S3_BUCKET: 'acme', S3_ENDPOINT: 'https://r2.example.com' }),
      ),
    ).toBeInstanceOf(S3StorageDriver);
  });
});

describe('PreviewTokens', () => {
  it('signs a link for an hour, on a key of its own', async () => {
    let now = NOW;
    const tokens = new PreviewTokens(testEnv(), () => now);
    const { token, expiresAt } = await tokens.sign('post', 'p1');
    expect(expiresAt).toEqual(new Date(NOW.getTime() + 3_600_000));
    expect(await tokens.verify(token)).toEqual({ kind: 'post', id: 'p1' });
    expect(
      await new PreviewTokens(
        testEnv({ JWT_SECRET: 'another-secret-long-enough-for-hs256-0002' }),
        () => now,
      ).verify(token),
    ).toBeNull();
    now = new Date(NOW.getTime() + 3_601_000);
    expect(await tokens.verify(token)).toBeNull();
    expect(await tokens.verify('nonsense')).toBeNull();
  });
});

describe('CmsEntries', () => {
  it('numbers a slug made from the title, refuses a taken one given', async () => {
    const entries = entriesWith(contentRepo());
    const store = {
      takenSlugs: vi.fn().mockResolvedValue(['news', 'news-2']),
      translationOf: vi.fn(),
      findById: vi.fn(),
    };
    expect(await entries.slug(store, 'post', 'ar', undefined, 'News')).toBe('news-3');
    await expect(entries.slug(store, 'post', 'ar', 'news', 'x')).rejects.toMatchObject({
      items: [expect.objectContaining({ code: 'CMS_SLUG_TAKEN' })],
    });
    expect(await entries.slug(store, 'post', 'ar', 'fresh', 'x')).toBe('fresh');
  });

  it('links translations to originals only, one per language', async () => {
    const entries = entriesWith(contentRepo());
    const store = {
      takenSlugs: vi.fn(),
      translationOf: vi.fn().mockResolvedValue(false),
      findById: vi.fn().mockResolvedValue({ locale: 'ar', translationOfId: null }),
    };
    await expect(entries.checkTranslation(store, 'o1', 'en')).resolves.toBeUndefined();
    await expect(entries.checkTranslation(store, null, 'en')).resolves.toBeUndefined();
    const reason = (p: Promise<unknown>) =>
      p.then(
        () => null,
        (e: AppError) => e.items[0]?.meta?.reason,
      );
    expect(await reason(entries.checkTranslation(store, 'o1', 'ar'))).toBe('same-locale');
    expect(
      await reason(
        entries.checkTranslation(store, 'self', 'en', { id: 'self', hasTranslations: false }),
      ),
    ).toBe('self');
    expect(
      await reason(entries.checkTranslation(store, 'o1', 'en', { id: 's', hasTranslations: true })),
    ).toBe('has-translations');
    store.translationOf.mockResolvedValueOnce(true);
    expect(await reason(entries.checkTranslation(store, 'o1', 'en'))).toBe('taken');
    store.findById.mockResolvedValueOnce({ locale: 'ar', translationOfId: 'x' });
    expect(await reason(entries.checkTranslation(store, 'o1', 'en'))).toBe('translation');
    store.findById.mockResolvedValueOnce(null);
    await expect(entries.checkTranslation(store, 'o1', 'en')).rejects.toMatchObject({
      items: [expect.objectContaining({ code: 'NOT_FOUND', field: 'translationOfId' })],
    });
  });

  it('checks that a cover and the images shown are the library’s images', async () => {
    const content = contentRepo();
    const entries = entriesWith(content);
    content.media.mockResolvedValue([mediaRow(), mediaRow({ id: 'pdf', mime: 'application/pdf' })]);
    await expect(
      entries.checkRefs([{ type: 'image', mediaId: 'm1' }], 'm1'),
    ).resolves.toBeUndefined();
    await expect(entries.checkRefs([], 'pdf')).rejects.toMatchObject({
      items: [expect.objectContaining({ code: 'FILE_TYPE_NOT_ALLOWED', field: 'coverId' })],
    });
    await expect(entries.checkRefs([], 'gone')).rejects.toMatchObject({
      items: [expect.objectContaining({ code: 'NOT_FOUND', field: 'coverId' })],
    });
    await expect(
      entries.checkRefs(
        [
          { type: 'paragraph', text: 'x' },
          { type: 'image', mediaId: 'pdf' },
        ],
        null,
      ),
    ).rejects.toMatchObject({
      items: [expect.objectContaining({ code: 'CMS_BLOCK_INVALID', field: 'blocks.1.mediaId' })],
    });
    expect(entries.mediaIdsOf([{ type: 'image', mediaId: 'm1' }], 'c1')).toEqual(['c1', 'm1']);
  });

  it('checks that the records a body names are there, and leaves out of a version those gone', async () => {
    const [FORM, GONE] = [
      'b6c6cc24-20bd-4d0b-a7f9-3889b0d9cbe1',
      'c6c6cc24-20bd-4d0b-a7f9-3889b0d9cbe2',
    ];
    const content = contentRepo();
    content.listed.mockResolvedValue([FORM]);
    const entries = entriesWith(content);
    const naming = (form: string) =>
      checkBlocks([{ type: 'section', section: 'form', data: { title: 'اطلب', form } }]);
    await expect(entries.checkRefs(naming(FORM), null)).resolves.toBeUndefined();
    expect(content.listed).toHaveBeenCalledWith('forms', [FORM]);
    await expect(entries.checkRefs(naming(GONE), null)).rejects.toMatchObject({
      items: [expect.objectContaining({ code: 'CMS_BLOCK_INVALID', field: 'blocks.0.data.form' })],
    });
    expect(derivedOf('t', null, naming(FORM)).uses).toEqual([`forms:${FORM}`]);

    const snapshot = { title: 't', blocks: [...naming(FORM), ...naming(GONE)], coverId: null };
    content.revision.mockResolvedValue({ snapshot });
    const { blocks } = await entries.snapshot('page', 'p1', 'r1');
    expect(blocks.map((b) => b.type === 'section' && b.data.form)).toEqual([FORM, '']);
    expect(blocks[1]).toMatchObject({ data: { title: 'اطلب' } });
  });

  it('keeps an old address only when the entry was public', async () => {
    const content = contentRepo();
    const entries = entriesWith(content);
    const db = {} as never;
    await entries.moveSlug(
      'page',
      { id: 'p1', locale: 'ar', slug: 'old', publishedAt: null },
      'new',
      db,
    );
    expect(content.keepOldSlug).not.toHaveBeenCalled();
    expect(content.releaseOldSlug).toHaveBeenCalledWith('page', 'ar', 'new', db);
    await entries.moveSlug(
      'page',
      { id: 'p1', locale: 'ar', slug: 'old', publishedAt: NOW },
      'new',
      db,
    );
    expect(content.keepOldSlug).toHaveBeenCalledWith('page', 'ar', 'old', 'p1', db);
    content.releaseOldSlug.mockClear();
    await entries.moveSlug(
      'page',
      { id: 'p1', locale: 'ar', slug: 'same', publishedAt: NOW },
      'same',
      db,
    );
    expect(content.releaseOldSlug).not.toHaveBeenCalled();
  });

  it('restores a revision without the images deleted since', async () => {
    const content = contentRepo();
    const entries = entriesWith(content);
    content.revision.mockResolvedValue({
      id: 'r1',
      version: 1,
      createdAt: NOW,
      author: null,
      snapshot: {
        title: 't',
        slug: 's',
        summary: null,
        seoTitle: null,
        seoDescription: null,
        coverId: 'gone',
        blocks: [
          { type: 'image', mediaId: 'gone' },
          { type: 'image', mediaId: 'm1' },
        ],
      },
    });
    content.media.mockResolvedValue([mediaRow()]);
    const s = await entries.snapshot('page', 'p1', 'r1');
    expect(s.blocks).toEqual([{ type: 'image', mediaId: 'm1' }]);
    expect(s.coverId).toBeNull();
    content.revision.mockResolvedValue(null);
    await expect(entries.snapshot('page', 'p1', 'r2')).rejects.toMatchObject({ status: 404 });
  });

  it('dates a publication: the time given, else the one it had, else now', () => {
    const entries = entriesWith(contentRepo());
    expect(entries.publishedAt('2027-01-01T00:00:00Z', null)).toEqual(
      new Date('2027-01-01T00:00:00Z'),
    );
    expect(entries.publishedAt(undefined, new Date(0))).toEqual(new Date(0));
    expect(entries.publishedAt(undefined, null)).toEqual(NOW);
    expect(entries.url(sitePath('post', 'en', 'hi'))).toBe('https://acme.sa/en/blog/hi');
    expect(entries.state({ status: 'published', publishedAt: '2099-01-01T00:00:00Z' })).toBe(
      'scheduled',
    );
  });
});
