import { validateBlocks } from '@rawasi/cms';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SECTIONS } from '../../../cms/common/sections';
import type { ICmsPagesService } from '../../../cms/pages/interfaces/pages.service.interface';
import type { ICountsRepository } from '../../report/interfaces/counts.repository.interface';
import type { IMarketingPagesRepository } from '../interfaces/pages.repository.interface';
import { MarketingPagesService } from '../pages.service';
import { PAGE_TEMPLATES, templateBlocks } from '../templates';

const NOW = new Date('2026-12-24T21:30:00Z');
const page = (more: object = {}) => ({
  id: 'p-1',
  locale: 'ar',
  slug: 'عرض-الشتاء',
  title: 'عرض الشتاء',
  status: 'published',
  state: 'published',
  publishedAt: NOW,
  translationOfId: null,
  translatedTo: [],
  url: 'https://acme.sa/عرض-الشتاء',
  isHome: false,
  updatedBy: null,
  updatedAt: NOW,
  blocks: [{ type: 'paragraph', text: 'x' }],
  ...more,
});

describe('MarketingPagesService', () => {
  let pages: { [K in keyof ICmsPagesService]: ReturnType<typeof vi.fn> };
  let repo: { [K in keyof IMarketingPagesRepository]: ReturnType<typeof vi.fn> };
  let counts: { [K in keyof ICountsRepository]: ReturnType<typeof vi.fn> };
  let service: MarketingPagesService;

  beforeEach(() => {
    pages = {
      list: vi.fn().mockResolvedValue({
        data: [page(), page({ id: 'p-2', title: 'صفحة هادئة' })],
        meta: { total: 2, page: 1, limit: 20, totalPages: 1 },
      }),
      get: vi.fn().mockResolvedValue(page()),
      create: vi.fn().mockResolvedValue(page({ status: 'draft' })),
      duplicate: vi.fn().mockResolvedValue(page({ id: 'p-3' })),
    } as unknown as typeof pages;
    repo = {
      find: vi.fn().mockResolvedValue({ campaign: 'Winter Sale', audience: 'الأمهات' }),
      findMany: vi
        .fn()
        .mockResolvedValue([{ pageId: 'p-1', campaign: 'Winter Sale', audience: null }]),
      save: vi.fn(),
      remove: vi.fn(),
    };
    counts = {
      bySource: vi.fn().mockResolvedValue([]),
      byDay: vi.fn().mockResolvedValue([]),
      byPage: vi.fn().mockResolvedValue([
        { pageId: 'p-1', visits: 40, contacts: 3 },
        { pageId: 'p-1', leads: 2 },
      ]),
      spends: vi.fn(),
      campaignPages: vi
        .fn()
        .mockResolvedValue([{ id: 'p-1', title: 'عرض الشتاء', campaign: 'Winter Sale' }]),
      spentCampaigns: vi.fn().mockResolvedValue([]),
    };
    service = new MarketingPagesService(
      pages as unknown as ICmsPagesService,
      repo as unknown as IMarketingPagesRepository,
      counts as unknown as ICountsRepository,
      () => NOW,
    );
  });

  it.each(PAGE_TEMPLATES.flatMap((t) => (['ar', 'en'] as const).map((l) => [t.key, l] as const)))(
    'starts from «%s» in %s: a whole page with its form',
    (key, locale) => {
      const template = PAGE_TEMPLATES.find((t) => t.key === key)!;
      const { blocks, errors } = validateBlocks(
        templateBlocks(template, locale, 'عنوان الصفحة'),
        SECTIONS,
      );
      expect(errors).toEqual([]);
      const written = JSON.stringify(blocks);
      expect(written).toContain('عنوان الصفحة');
      const anchors = blocks.flatMap((b) => (b.type === 'section' ? [b.style.anchor] : []));
      expect(anchors).toContain('form');
      // No Arabic in an English page but the title it was given.
      if (locale === 'en')
        expect(written.replaceAll('عنوان الصفحة', '')).not.toMatch(/[\u0600-\u06ff]/);
    },
  );

  it('names its templates in the language asked for', () => {
    expect(service.templates('en')[0]).toMatchObject({
      key: 'service',
      name: 'A service or product',
      sections: ['form', 'cards', 'questions', 'action'],
    });
    expect(service.templates('ar')[0]!.name).toBe('خدمة أو منتج');
  });

  it('lists the campaigns’ pages alone, each with what it brought', async () => {
    const { data } = await service.list({ page: 1, limit: 20, days: 30, search: 'شتاء' });
    expect(pages.list).toHaveBeenCalledWith({
      page: 1,
      limit: 20,
      search: 'شتاء',
      campaign: true,
    });
    expect(counts.byPage).toHaveBeenCalledWith(['p-1', 'p-2'], {
      from: '2026-11-26',
      to: '2026-12-25',
    });
    expect(data[0]).toMatchObject({
      id: 'p-1',
      campaign: 'Winter Sale',
      numbers: { visits: 40, contacts: 3, leads: 2, leadRate: 5 },
    });
    expect(data[1]).toMatchObject({ campaign: null, numbers: { visits: 0, leadRate: null } });
    // A page's own body is not a list's to carry.
    expect(data[0]).not.toHaveProperty('blocks');
  });

  it('makes a draft from a template, kept out of search engines', async () => {
    await service.create({ template: 'offer', title: 'عرض الشتاء', campaign: 'Winter Sale' }, 'u1');
    expect(pages.create).toHaveBeenCalledWith(
      expect.objectContaining({
        locale: 'ar',
        title: 'عرض الشتاء',
        noindex: true,
        frame: 'minimal',
      }),
      'u1',
    );
    expect(repo.save).toHaveBeenCalledWith('p-1', {
      campaign: 'Winter Sale',
      audience: 'من تصلهم إعلانات العرض',
    });
    await expect(service.create({ template: 'nope', title: 'عرض' }, 'u1')).rejects.toMatchObject({
      status: 400,
      response: { errors: [{ field: 'template' }] },
    });
  });

  it('makes a page of the site’s own a campaign’s, and puts it back', async () => {
    await service.save('p-1', { campaign: 'Winter Sale' });
    expect(repo.save).toHaveBeenCalledWith('p-1', { campaign: 'Winter Sale' });
    await service.release('p-1');
    expect(repo.remove).toHaveBeenCalledWith('p-1');
  });

  it('knows a campaign’s page from the site’s own', async () => {
    repo.find.mockResolvedValue(null);
    await expect(service.get('p-1')).rejects.toMatchObject({ status: 404 });
    await expect(service.duplicate('p-1', 'u1')).rejects.toMatchObject({ status: 404 });
    await expect(service.release('p-1')).rejects.toMatchObject({ status: 404 });
    expect(pages.duplicate).not.toHaveBeenCalled();
  });

  it('copies a page for another campaign: it is named after none yet', async () => {
    expect(await service.duplicate('p-1', 'u1')).toMatchObject({ id: 'p-3', campaign: null });
    expect(repo.save).toHaveBeenCalledWith('p-3', { campaign: null, audience: 'الأمهات' });
  });

  it('says what brought people to a page, and how it went day by day', async () => {
    counts.byDay.mockResolvedValue([{ day: '2026-12-25', visits: 12 }]);
    counts.bySource = vi.fn(({ to }: { to: string }) =>
      Promise.resolve(
        to === '2026-12-25'
          ? [
              { channel: 'tiktok', campaign: 'winter-sale', visits: 9 },
              { channel: 'tiktok', campaign: 'winter-sale', leads: 1 },
              { channel: 'direct', campaign: '', visits: 3 },
              { channel: null, campaign: '', leads: 1 },
            ]
          : [{ channel: 'direct', campaign: '', visits: 5 }],
      ),
    );
    const report = await service.report('p-1', 7);
    expect(counts.byDay).toHaveBeenCalledWith({
      pageId: 'p-1',
      from: '2026-12-19',
      to: '2026-12-25',
    });
    expect(report.numbers).toMatchObject({ visits: 12, leads: 2, leadRate: 16.7 });
    expect(report.previous).toMatchObject({ visits: 5, leads: 0 });
    expect(report.days).toHaveLength(7);
    expect(report.days.at(-1)).toMatchObject({ day: '2026-12-25', visits: 12 });
    expect(report.sources).toMatchObject([
      { channel: 'tiktok', campaign: 'Winter Sale', visits: 9, leads: 1 },
      { channel: null, campaign: null, leads: 1 },
      { channel: 'direct', campaign: null, visits: 3 },
    ]);
    // Money is the report's to show, for who may read that.
    expect(report.numbers).not.toHaveProperty('revenue');
  });

  it('puts sources that brought the same in one order, whatever order the database gives', async () => {
    const one = ([channel, campaign]: string[]) => ({ channel, campaign, leads: 1 });
    const inOrder = [
      ['snapchat', 'spring'],
      ['tiktok', 'autumn'],
      ['tiktok', 'winter-sale'],
    ];
    for (const given of [inOrder, [...inOrder].reverse()]) {
      counts.bySource.mockResolvedValue(given.map(one));
      const { sources } = await service.report('p-1', 7);
      expect(sources.map((s) => s.channel)).toEqual(['snapchat', 'tiktok', 'tiktok']);
      expect(sources.map((s) => s.campaign)).toEqual(['spring', 'autumn', 'Winter Sale']);
    }
  });
});
