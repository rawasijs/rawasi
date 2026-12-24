import { beforeEach, describe, expect, it, vi } from 'vitest';
import { linksService, NOW, type Mocked } from '../../common/tests/fixtures';
import type { ICmsLinksService } from '../../links/interfaces/links.service.interface';
import type { ICmsMenusRepository } from '../interfaces/menus.repository.interface';
import { CmsMenusService } from '../menus.service';

describe('CmsMenusService', () => {
  let repo: Mocked<ICmsMenusRepository>;
  let links: Mocked<ICmsLinksService>;
  let service: CmsMenusService;
  const target = (path: string) => ({
    ...{ path, kind: 'own', title: 'x', state: 'open', locale: 'en', id: null },
  });

  beforeEach(() => {
    repo = {
      all: vi.fn().mockResolvedValue([
        {
          id: 'x',
          key: 'footer',
          locale: 'en',
          items: [{ label: 'Home', href: '/en' }],
          updatedAt: NOW,
        },
      ]),
      find: vi.fn(),
      save: vi.fn((key: string, locale: string) =>
        Promise.resolve({ id: 'x', key, locale, items: [], updatedAt: NOW }),
      ),
    };
    links = linksService();
    service = new CmsMenusService(
      repo as unknown as ICmsMenusRepository,
      links as unknown as ICmsLinksService,
    );
  });

  it('lists every menu in every language, empty ones too, each with what its links open', async () => {
    links.targetsOf.mockResolvedValue([target('/en')]);
    const menus = await service.list();
    expect(links.targetsOf).toHaveBeenCalledExactlyOnceWith(['/en']);
    expect(menus.map((m) => `${m.key}/${m.locale}`)).toEqual([
      'header/ar',
      'header/en',
      'footer/ar',
      'footer/en',
    ]);
    const empty = { key: 'header', locale: 'ar', items: [], links: [], updatedAt: null };
    expect(menus[0]).toEqual(empty);
    expect(menus[3]!.items).toEqual([{ label: 'Home', href: '/en' }]);
    expect(menus[3]!.links).toEqual([target('/en')]);
  });

  it('saves checked links, refuses wrong ones', async () => {
    links.targetsOf.mockResolvedValue([target('/about')]);
    const saved = await service.update(
      { key: 'header', locale: 'ar' },
      { items: [{ label: ' من نحن ', href: '/about' }] },
    );
    expect(repo.save).toHaveBeenCalledWith('header', 'ar', [{ label: 'من نحن', href: '/about' }]);
    expect(saved.items).toEqual([{ label: 'من نحن', href: '/about' }]);
    expect(saved.links).toEqual([target('/about')]);
    await expect(
      service.update({ key: 'header', locale: 'ar' }, { items: [{ label: '', href: '/' }] }),
    ).rejects.toMatchObject({
      items: [expect.objectContaining({ code: 'CMS_MENU_INVALID', field: 'items.0.label' })],
    });
  });
});
