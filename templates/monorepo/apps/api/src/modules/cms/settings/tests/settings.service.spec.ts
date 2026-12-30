import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MediaUrls } from '../../common/media-urls';
import { mediaRow, NOW, testEnv, type Mocked } from '../../common/tests/fixtures';
import type { ICmsSettingsRepository } from '../interfaces/settings.repository.interface';
import { CmsSettingsService } from '../settings.service';

describe('CmsSettingsService', () => {
  let repo: Mocked<ICmsSettingsRepository>;
  let service: CmsSettingsService;
  const body = { name: { ar: 'رواسي', en: 'Rawasi' } };

  beforeEach(() => {
    repo = {
      find: vi.fn().mockResolvedValue(null),
      save: vi.fn(),
      saveLook: vi.fn(),
      saveSeo: vi.fn(),
      saveOptions: vi.fn(),
      saveTracking: vi.fn(),
      saveWords: vi.fn(),
      saveHome: vi.fn(),
      media: vi.fn(),
      mediaMime: vi.fn().mockResolvedValue('image/png'),
      pageLocale: vi.fn().mockResolvedValue('ar'),
    };
    const env = testEnv({ APP_NAME: 'أكمي' });
    service = new CmsSettingsService(
      repo as unknown as ICmsSettingsRepository,
      new MediaUrls(env),
      env,
    );
  });

  it('starts from the app’s name before the first save', async () => {
    expect(await service.get()).toMatchObject({
      name: { ar: 'أكمي', en: null },
      tagline: null,
      logo: null,
      social: {},
      siteUrl: 'https://acme.sa',
      updatedAt: null,
    });
  });

  it('reads both languages back, and the logo with its address', async () => {
    repo.find.mockResolvedValue({
      id: 'site',
      name: { ar: 'رواسي', en: 'Rawasi' },
      tagline: { ar: 'سطر' },
      description: 'not localized',
      address: null,
      logoId: 'm1',
      logo: mediaRow(),
      homePageId: null,
      homePage: null,
      email: null,
      phone: null,
      whatsapp: null,
      social: { x: 'https://x.com/a' },
      updatedAt: NOW,
    });
    expect(await service.get()).toMatchObject({
      name: { ar: 'رواسي', en: 'Rawasi' },
      tagline: { ar: 'سطر', en: null },
      description: null,
      logo: { id: 'm1', url: 'https://cdn.acme.sa/media/cms/2026/12/m1.png' },
      social: { x: 'https://x.com/a' },
    });
  });

  it('saves everything sent, blanks as none, an email lower-cased', async () => {
    await service.update({
      ...body,
      email: 'Info@Acme.SA',
      social: { x: 'https://x.com/a', instagram: '' },
      logoId: 'm1',
    });
    expect(repo.save).toHaveBeenCalledWith({
      name: body.name,
      tagline: null,
      description: null,
      address: null,
      logoId: 'm1',
      homePageId: null,
      email: 'info@acme.sa',
      phone: null,
      whatsapp: null,
      social: { x: 'https://x.com/a' },
    });
  });

  it('takes only an image as the logo and an Arabic page as home', async () => {
    repo.mediaMime.mockResolvedValue('application/pdf');
    await expect(service.update({ ...body, logoId: 'm1' })).rejects.toMatchObject({
      items: [expect.objectContaining({ code: 'FILE_TYPE_NOT_ALLOWED', field: 'logoId' })],
    });
    repo.mediaMime.mockResolvedValue(null);
    await expect(service.update({ ...body, logoId: 'm1' })).rejects.toMatchObject({ status: 400 });
    repo.pageLocale.mockResolvedValue('en');
    await expect(service.update({ ...body, homePageId: 'p1' })).rejects.toMatchObject({
      items: [expect.objectContaining({ code: 'NOT_FOUND', field: 'homePageId' })],
    });
  });
});
