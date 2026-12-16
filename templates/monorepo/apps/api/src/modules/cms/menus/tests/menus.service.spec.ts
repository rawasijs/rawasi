import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NOW, type Mocked } from '../../common/tests/fixtures';
import type { ICmsMenusRepository } from '../interfaces/menus.repository.interface';
import { CmsMenusService } from '../menus.service';

describe('CmsMenusService', () => {
  let repo: Mocked<ICmsMenusRepository>;
  let service: CmsMenusService;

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
    service = new CmsMenusService(repo as unknown as ICmsMenusRepository);
  });

  it('lists every menu in every language, empty ones too', async () => {
    const menus = await service.list();
    expect(menus.map((m) => `${m.key}/${m.locale}`)).toEqual([
      'header/ar',
      'header/en',
      'footer/ar',
      'footer/en',
    ]);
    expect(menus[0]).toEqual({ key: 'header', locale: 'ar', items: [], updatedAt: null });
    expect(menus[3]!.items).toEqual([{ label: 'Home', href: '/en' }]);
  });

  it('saves checked links, refuses wrong ones', async () => {
    const saved = await service.update(
      { key: 'header', locale: 'ar' },
      { items: [{ label: ' من نحن ', href: '/about' }] },
    );
    expect(repo.save).toHaveBeenCalledWith('header', 'ar', [{ label: 'من نحن', href: '/about' }]);
    expect(saved.items).toEqual([{ label: 'من نحن', href: '/about' }]);
    await expect(
      service.update({ key: 'header', locale: 'ar' }, { items: [{ label: '', href: '/' }] }),
    ).rejects.toMatchObject({
      items: [expect.objectContaining({ code: 'CMS_MENU_INVALID', field: 'items.0.label' })],
    });
  });
});
