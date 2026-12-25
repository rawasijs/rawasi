import { beforeEach, describe, expect, it, vi } from 'vitest';
import { linksService, NOW, type Mocked } from '../../common/tests/fixtures';
import type { ICmsLinksService } from '../../links/interfaces/links.service.interface';
import type { ICmsMenusRepository } from '../../menus/interfaces/menus.repository.interface';
import type { ICmsSettingsRepository } from '../../settings/interfaces/settings.repository.interface';
import type { ICmsChecklistRepository } from '../checklist.repository';
import { CmsChecklistService } from '../checklist.service';

describe('CmsChecklistService', () => {
  let settings: { find: ReturnType<typeof vi.fn> };
  let menus: { find: ReturnType<typeof vi.fn> };
  let links: Mocked<ICmsLinksService>;
  let repo: Mocked<ICmsChecklistRepository>;
  let service: CmsChecklistService;
  const left = async () =>
    Object.fromEntries((await service.get()).items.map((i) => [i.key, i.left]));

  beforeEach(() => {
    settings = { find: vi.fn().mockResolvedValue(null) };
    menus = { find: vi.fn().mockResolvedValue(null) };
    links = linksService();
    links.broken.mockResolvedValue({ data: [], meta: { total: 0 } });
    repo = {
      pagesWithoutEnglish: vi.fn().mockResolvedValue(0),
      homeIsLive: vi.fn().mockResolvedValue(false),
    };
    service = new CmsChecklistService(
      settings as unknown as ICmsSettingsRepository,
      menus as unknown as ICmsMenusRepository,
      links as unknown as ICmsLinksService,
      repo as unknown as ICmsChecklistRepository,
      () => NOW,
    );
  });

  it('says what a new site lacks', async () => {
    expect(await left()).toEqual({
      ...{ logo: 1, home: 1, menu: 1, contact: 1, whatsapp: 1, social: 1 },
      ...{ links: 0, english: 0, analytics: 1 },
    });
  });

  it('counts what is left of a site that has them', async () => {
    settings.find.mockResolvedValue({
      ...{ logoId: 'm1', email: 'info@acme.sa', phone: '+966500000000', whatsapp: '+966500000000' },
      social: { x: 'https://x.com/a' },
      tracking: { codes: { ga4: 'G-AB12CD34' } },
    });
    menus.find.mockResolvedValue({ items: [{ label: 'x', href: '/' }] });
    links.broken.mockResolvedValue({ data: [], meta: { total: 4 } });
    repo.pagesWithoutEnglish.mockResolvedValue(2);
    repo.homeIsLive.mockResolvedValue(true);
    expect(await left()).toEqual({
      ...{ logo: 0, home: 0, menu: 0, contact: 0, whatsapp: 0, social: 0 },
      ...{ links: 4, english: 2, analytics: 0 },
    });
    expect(repo.homeIsLive).toHaveBeenCalledWith(NOW);
  });
});
