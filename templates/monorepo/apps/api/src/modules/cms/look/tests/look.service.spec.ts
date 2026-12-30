import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Outside, OutsideError } from '../../../../common/outside';
import { MediaUrls } from '../../common/media-urls';
import { mediaRow, testEnv, type Mocked } from '../../common/tests/fixtures';
import type { ICmsLinksService } from '../../links/interfaces/links.service.interface';
import type { ICmsSettingsRepository } from '../../settings/interfaces/settings.repository.interface';
import type { FooterItemDto, UpdateCmsLookDto } from '../dto/look.dto';
import { DEFAULT_LOOK, footerMediaIds, readLook } from '../look';
import { CmsLookService } from '../look.service';

const MARK = '0190d0c1-0000-7000-8000-000000000001';
const SHORT = 'https://maps.app.goo.gl/AbC123';
const PLACE = 'https://www.google.com/maps/@24.71,46.67,15z';

const withItems = (...items: FooterItemDto[]): UpdateCmsLookDto => ({
  ...DEFAULT_LOOK,
  footer: {
    ...DEFAULT_LOOK.footer,
    rows: [
      {
        layout: '1',
        ground: 'inherit',
        space: 'normal',
        cells: [{ items, phoneHidden: false }],
      },
    ],
  },
});

describe('CmsLookService', () => {
  let repo: Mocked<ICmsSettingsRepository>;
  let asked: string[];
  let answer: () => { status: number; headers: Record<string, string>; body: Buffer };
  let service: CmsLookService;
  const items = async () => (await service.get()).footer.rows[0]!.cells[0]!.items;

  beforeEach(() => {
    asked = [];
    answer = () => ({ status: 302, headers: { location: PLACE }, body: Buffer.alloc(0) });
    let look: unknown = null;
    repo = {
      find: vi.fn(() => Promise.resolve(look ? { look } : null)),
      save: vi.fn(),
      saveLook: vi.fn((data: { look: unknown }) => {
        look = data.look;
        return Promise.resolve();
      }),
      saveSeo: vi.fn(),
      saveTracking: vi.fn(),
      saveWords: vi.fn(),
      saveHome: vi.fn(),
      saveOptions: vi.fn(),
      media: vi.fn((ids: string[]) =>
        Promise.resolve(ids.includes(MARK) ? [mediaRow({ id: MARK, mime: 'image/svg+xml' })] : []),
      ),
      mediaMime: vi.fn(),
      pageLocale: vi.fn(),
    };
    const outside = new Outside((url) => {
      asked.push(url.href);
      return Promise.resolve(answer());
    });
    outside.resolve = () => Promise.resolve(['93.184.216.34']);
    service = new CmsLookService(
      repo as unknown as ICmsSettingsRepository,
      { targetsOf: vi.fn().mockResolvedValue([]) } as unknown as ICmsLinksService,
      new MediaUrls(testEnv()),
      outside,
    );
  });

  it('keeps licences with their marks and numbers, and pictures with their links', async () => {
    await service.update(
      withItems(
        {
          kind: 'licences',
          size: 'large',
          licences: [
            { name: { ar: 'الهيئة العامة' }, number: '10203040', mediaId: MARK, href: '/licences' },
            { name: { ar: 'الغرفة التجارية' } },
          ],
          // Not what a list of licences shows.
          text: { ar: 'نص' },
          images: [{ mediaId: MARK }],
        },
        { kind: 'images', images: [{ mediaId: MARK, href: 'https://e.example/' }] },
      ),
    );
    const [licences, images] = await items();
    expect(licences).toMatchObject({ kind: 'licences', size: 'large', text: null, images: [] });
    expect(licences!.licences).toMatchObject([
      { number: '10203040', href: '/licences', media: { id: MARK, mime: 'image/svg+xml' } },
      { number: null, href: null, mediaId: null, media: null },
    ]);
    expect(images).toMatchObject({
      size: 'medium',
      images: [{ media: { id: MARK }, alt: null, href: 'https://e.example/' }],
    });
  });

  it('refuses a picture that is none, and a link that leads nowhere, by its field', async () => {
    const field = async (item: FooterItemDto) =>
      service.update(withItems(item)).then(
        () => null,
        (e: { items: { field: string }[] }) => e.items[0]!.field,
      );
    const at = 'footer.rows.0.cells.0.items.0';
    expect(await field({ kind: 'images', images: [{ mediaId: 'gone' }] })).toBe(
      `${at}.images.0.mediaId`,
    );
    repo.media.mockResolvedValue([mediaRow({ id: MARK, mime: 'application/pdf' })]);
    expect(
      await field({ kind: 'licences', licences: [{ name: { ar: 'رخصة' }, mediaId: MARK }] }),
    ).toBe(`${at}.licences.0.mediaId`);
    expect(
      await field({
        kind: 'licences',
        licences: [{ name: { ar: 'رخصة' }, href: 'javascript:alert(1)' }],
      }),
    ).toBe(`${at}.licences.0.href`);
    expect(repo.saveLook).not.toHaveBeenCalled();
  });

  it('follows a short map link once, and draws the place it leads to', async () => {
    const map = (show: boolean): FooterItemDto => ({
      kind: 'map',
      map: { url: SHORT, address: { ar: 'الرياض' }, show },
    });
    // Only a link: nothing is asked.
    await service.update(withItems(map(false)));
    expect((await items())[0]!.map).toMatchObject({ url: SHORT, embed: null });
    expect(asked).toEqual([]);
    await service.update(withItems(map(true)));
    await service.update(withItems(map(true)));
    expect(asked).toEqual([SHORT]);
    expect((await items())[0]!.map).toMatchObject({
      url: SHORT,
      show: true,
      embed: 'https://www.google.com/maps?q=24.71%2C46.67&z=15&output=embed',
    });
  });

  it('keeps the map of «Embed a map» while its link is the same', async () => {
    const embed = 'https://www.google.com/maps/embed?pb=!1m1!2d46.675295!3d24.713552';
    const save = (url: string) =>
      service.update(withItems({ kind: 'map', map: { url, show: true } })).then(items);
    const url = (await save(embed))[0]!.map!.url;
    expect((await save(url))[0]!.map).toMatchObject({ url, embed });
    expect((await save(PLACE))[0]!.map!.embed).toContain('24.71%2C46.67');
    expect(asked).toEqual([]);
  });

  it('saves a map no one can follow as its link alone', async () => {
    const save = () =>
      service.update(withItems({ kind: 'map', map: { url: SHORT, show: true } })).then(items);
    answer = () => ({ status: 200, headers: {}, body: Buffer.alloc(0) });
    expect((await save())[0]!.map).toMatchObject({ url: SHORT, embed: null });
    answer = () => {
      throw new OutsideError('NOT_ANSWERING');
    };
    expect((await save())[0]!.map).toMatchObject({ url: SHORT, embed: null });
  });

  it('names the files the footer shows, and reads one saved before it had them', () => {
    const { footer } = readLook({
      footer: {
        rows: [
          {
            layout: '1',
            cells: [
              {
                phoneHidden: false,
                items: [
                  { kind: 'text', text: { ar: 'نص' } },
                  { kind: 'images', images: [{ mediaId: 'a' }, { mediaId: 'b' }] },
                  { kind: 'licences', licences: [{ mediaId: 'a' }, { mediaId: null }] },
                ],
              },
            ],
          },
        ],
      },
    });
    expect(footer.rows[0]!.cells[0]!.items[0]).toMatchObject({
      images: [],
      licences: [],
      map: null,
      size: 'medium',
    });
    expect(footerMediaIds(footer.rows)).toEqual(['a', 'b']);
  });
});
