import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CmsLook, CmsSeoSettings, CmsSettings } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { CmsLookPage } from './CmsLookPage';
import { bodyOf, siteOf, valuesOf } from './values';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    cms: {
      look: { get: vi.fn(), save: vi.fn() },
      settings: { get: vi.fn(), save: vi.fn() },
      seo: { get: vi.fn(), save: vi.fn() },
      media: { list: vi.fn(), upload: vi.fn() },
      sections: vi.fn(),
    },
    site: { home: vi.fn(), details: vi.fn() },
  },
}));

const look: CmsLook = {
  links: [],
  brand: null,
  accent: null,
  adminBrand: null,
  displayFont: 'Readex Pro',
  textFont: 'IBM Plex Sans Arabic',
  corners: 'soft',
  header: {
    ground: 'light',
    layout: 'start',
    logoSize: 'medium',
    menuSpace: 'normal',
    menuSize: 'normal',
    menuAlign: 'end',
    sticky: true,
    overFilm: true,
    search: true,
    language: true,
    button: { label: { ar: 'ابدأ', en: null }, href: '/contact' },
    notice: null,
  },
  footer: {
    ground: 'light',
    rss: true,
    note: null,
    legalLinks: false,
    rows: [
      {
        layout: '1-1',
        ground: 'inherit',
        space: 'normal',
        cells: (['about', 'links'] as const).map((kind) => ({
          phoneHidden: false,
          items: [{ kind, title: null, text: null, button: null }],
        })),
      },
    ],
  },
  logo: null,
  darkLogo: null,
  icon: null,
};

const settings: CmsSettings = {
  name: { ar: 'أكمي', en: null },
  tagline: null,
  description: null,
  address: null,
  logo: null,
  homePage: null,
  email: null,
  phone: null,
  whatsapp: null,
  social: { x: 'https://x.com/acme' },
  siteUrl: 'https://acme.sa',
  updatedAt: null,
};
const seo: CmsSeoSettings = {
  titlePattern: null,
  organizationType: 'Restaurant',
  hideSite: false,
  blockAi: false,
  indexNow: true,
  verification: {},
  analytics: {},
  business: { hours: [], geo: null, priceRange: null, city: null },
};

describe('the identity', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.look.get).mockResolvedValue(look);
    vi.mocked(api.cms.look.save).mockReset().mockResolvedValue(look);
    vi.mocked(api.cms.sections).mockResolvedValue({ siteUrl: 'https://acme.sa', sections: [] });
    vi.mocked(api.site.home).mockRejectedValue(new Error('offline'));
    vi.mocked(api.site.details).mockRejectedValue(new Error('offline'));
    vi.mocked(api.cms.settings.get).mockResolvedValue(settings);
    vi.mocked(api.cms.settings.save).mockReset().mockResolvedValue(settings);
    vi.mocked(api.cms.seo.get).mockResolvedValue(seo);
    vi.mocked(api.cms.seo.save).mockReset().mockResolvedValue(seo);
  });

  it('saves the colour, the header and the footer chosen', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<CmsLookPage />, { path: '/cms/look' });
    const ready = await screen.findByRole('group', { name: /ألوان جاهزة: لون الهوية/ });
    const save = screen.getByRole('button', { name: 'احفظ الهوية' });
    expect(save).toBeDisabled();
    await userEvent.click(within(ready).getByRole('button', { name: '#be123c' }));
    await userEvent.click(screen.getByRole('radio', { name: 'الهيدر' }));
    await userEvent.click(
      within(screen.getByRole('radiogroup', { name: 'مكان الشعار' })).getByRole('radio', {
        name: 'في الوسط',
      }),
    );
    await userEvent.click(screen.getByRole('switch', { name: 'زر البحث' }));
    await userEvent.click(
      within(screen.getByRole('radiogroup', { name: 'المسافة بين الروابط' })).getByRole('radio', {
        name: 'واسعة',
      }),
    );
    await userEvent.click(screen.getByRole('radio', { name: 'الفوتر' }));
    await userEvent.type(screen.getByLabelText('سطر أخير'), 'صُنع في الرياض');
    // A row split wide and narrow; the links taken out, a text and the contact details put in.
    const row = screen.getByRole('group', { name: 'الصف 1' });
    await userEvent.click(within(row).getByRole('radio', { name: 'عريضة ثم ضيقة' }));
    await userEvent.click(within(row).getByRole('button', { name: 'احذف روابط الموقع' }));
    const [, second] = within(row).getAllByRole('button', { name: 'أضف عنصرًا' });
    await userEvent.click(second!);
    await userEvent.click(within(row).getByRole('button', { name: 'نص' }));
    await userEvent.type(within(row).getByLabelText('العنوان فوقه'), 'من نحن');
    await userEvent.type(within(row).getByLabelText('النص'), 'قهوة مختصة');
    await userEvent.click(within(row).getAllByRole('button', { name: 'أضف عنصرًا' })[1]!);
    await userEvent.click(within(row).getByRole('button', { name: 'تواصل معنا' }));
    expect(within(row).getByText('فاضي: ما راح يظهر حتى تعبّيه')).toBeInTheDocument();
    await userEvent.type(within(row).getByLabelText('البريد الإلكتروني'), 'hi@acme.sa');
    await userEvent.click(within(row).getAllByRole('checkbox', { name: 'تختفي على الجوال' })[0]!);
    await userEvent.click(save);
    await waitFor(() => expect(api.cms.look.save).toHaveBeenCalled());
    expect(vi.mocked(api.cms.look.save).mock.calls[0]![0]).toMatchObject({
      brand: '#be123c',
      logoId: null,
      header: {
        layout: 'center',
        menuSpace: 'wide',
        search: false,
        button: { label: { ar: 'ابدأ', en: null }, href: '/contact' },
        notice: null,
      },
      footer: {
        note: { ar: 'صُنع في الرياض', en: null },
        rows: [
          {
            layout: '2-1',
            cells: [
              { phoneHidden: true, items: [{ kind: 'about' }] },
              {
                phoneHidden: false,
                items: [
                  {
                    kind: 'text',
                    title: { ar: 'من نحن', en: null },
                    text: { ar: 'قهوة مختصة', en: null },
                  },
                  { kind: 'contact', title: null, text: null, button: null },
                ],
              },
            ],
          },
        ],
      },
    });
    // The contact details, where they belong: the site's settings, the rest as it was.
    await waitFor(() => expect(api.cms.settings.save).toHaveBeenCalled());
    expect(vi.mocked(api.cms.settings.save).mock.calls[0]![0]).toMatchObject({
      name: { ar: 'أكمي', en: null },
      email: 'hi@acme.sa',
      social: { x: 'https://x.com/acme' },
    });
    expect(api.cms.seo.save).not.toHaveBeenCalled();
  });

  it('takes a colour typed as its code, once it is one', async () => {
    renderScreen(<CmsLookPage />, { path: '/cms/look' });
    const code = await screen.findByLabelText('لون الهوية');
    await userEvent.type(code, '#0F766');
    expect(screen.getByRole('button', { name: 'احفظ الهوية' })).toBeDisabled();
    await userEvent.type(code, 'E');
    expect(code).toHaveValue('#0f766e');
    expect(screen.getByRole('button', { name: 'احفظ الهوية' })).toBeEnabled();
  });
});

describe('what the site wears before a save', () => {
  it('is in one language, Arabic standing in for what is not translated', () => {
    const values = valuesOf(look);
    values.header.notice = { text: { ar: 'خصم', en: 'Sale' }, href: '' };
    const { header } = siteOf(values, 'en').look;
    expect(header.button).toEqual({ label: 'ابدأ', href: '/contact' });
    expect(header.notice).toEqual({ text: 'Sale', href: null });
    values.header.button.href = ' ';
    expect(bodyOf(values).header.button).toBeNull();
  });
});
