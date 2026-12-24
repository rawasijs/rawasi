import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CmsSettings } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { CmsSettingsPage } from './CmsSettingsPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    cms: {
      settings: { get: vi.fn(), save: vi.fn() },
      pages: { lookup: vi.fn() },
      media: { list: vi.fn() },
    },
  },
}));

const settings: CmsSettings = {
  name: { ar: 'رواسي', en: null },
  tagline: null,
  description: null,
  address: null,
  logo: null,
  homePage: { id: 'p1', title: 'الرئيسية', slug: 'home' },
  email: 'info@acme.sa',
  phone: null,
  whatsapp: null,
  social: { x: 'https://x.com/acme' },
  siteUrl: 'https://acme.sa',
  updatedAt: '2026-12-01T09:00:00Z',
};

describe('the site’s settings', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.settings.get).mockResolvedValue(settings);
    vi.mocked(api.cms.settings.save).mockReset();
  });

  it('saves every detail, both languages, blanks as none', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.settings.save).mockResolvedValue({
      ...settings,
      updatedAt: '2026-12-02T09:00:00Z',
    });
    renderScreen(<CmsSettingsPage />, { path: '/cms/settings' });
    const name = await screen.findByLabelText('اسم الموقع بالإنجليزية');
    expect(screen.getByRole('link', { name: 'الإعدادات' })).toHaveAttribute('href', '/settings');
    // Nothing to save until something is changed.
    expect(screen.queryByRole('button', { name: 'احفظ' })).not.toBeInTheDocument();
    await userEvent.type(name, 'Rawasi');
    await userEvent.type(screen.getByLabelText('واتساب'), '0551234567');
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    await waitFor(() =>
      expect(api.cms.settings.save).toHaveBeenCalledWith({
        name: { ar: 'رواسي', en: 'Rawasi' },
        tagline: null,
        description: null,
        address: null,
        homePageId: 'p1',
        email: 'info@acme.sa',
        phone: null,
        whatsapp: '0551234567',
        social: {
          x: 'https://x.com/acme',
          instagram: '',
          snapchat: '',
          tiktok: '',
          linkedin: '',
          youtube: '',
          facebook: '',
        },
      }),
    );
    expect(await screen.findByText('حُفظت الإعدادات.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'افتح الموقع' })).toHaveAttribute(
      'href',
      'https://acme.sa',
    );
  });

  it('shows the details only, to someone who may not change them', async () => {
    renderScreen(<CmsSettingsPage />, { permissions: ['cms-settings:view'] });
    expect(await screen.findByDisplayValue('رواسي')).toHaveAttribute('readonly');
    expect(screen.queryByRole('button', { name: 'احفظ' })).not.toBeInTheDocument();
  });

  it('puts back what was saved when the change is given up', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<CmsSettingsPage />);
    await userEvent.type(await screen.findByLabelText('اسم الموقع بالإنجليزية'), 'Rawasi');
    await userEvent.click(screen.getByRole('button', { name: 'تراجع' }));
    expect(screen.getByLabelText('اسم الموقع بالإنجليزية')).toHaveValue('');
    expect(screen.queryByRole('button', { name: 'احفظ' })).not.toBeInTheDocument();
    expect(api.cms.settings.save).not.toHaveBeenCalled();
  });
});
