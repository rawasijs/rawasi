import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpError } from '@rawasi/http';
import type { CmsLook, CmsMedia, CmsSeoSettings, CmsSettings } from '@starter/api-types';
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

const blank = {
  title: null,
  text: null,
  button: null,
  map: null,
  images: [],
  size: 'medium' as const,
  licences: [],
};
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
          items: [{ kind, ...blank }],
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
  offices: [],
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
  business: { hours: [], geo: null, priceRange: null, city: null },
};

const file = (id: string, name: string, mime: string): CmsMedia => ({
  id,
  name,
  mime,
  url: `https://cdn.acme.sa/${name}`,
  alt: '',
  width: 80,
  height: 40,
  poster: null,
  size: 100,
  createdAt: '2026-12-16T09:00:00Z',
  updatedAt: '2026-12-16T09:00:00Z',
});
const mark = file('m1', 'mark.svg', 'image/svg+xml');
const pay = file('m2', 'pay.png', 'image/png');

describe('the identity', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.look.get).mockResolvedValue(look);
    vi.mocked(api.cms.look.save).mockReset().mockResolvedValue(look);
    vi.mocked(api.cms.sections).mockResolvedValue({ siteUrl: 'https://acme.sa', sections: [] });
    vi.mocked(api.site.home).mockRejectedValue(new Error('offline'));
    vi.mocked(api.site.details).mockRejectedValue(new Error('offline'));
    vi.mocked(api.cms.media.list).mockResolvedValue({
      data: [mark, pay],
      meta: { page: 1, limit: 24, total: 2, totalPages: 1 },
    });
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

  const footer = async (permissions?: string[]) => {
    const { api } = await import('@/api/client');
    renderScreen(<CmsLookPage />, { path: '/cms/look', ...(permissions ? { permissions } : {}) });
    await userEvent.click(await screen.findByRole('radio', { name: 'الفوتر' }));
    const row = within(screen.getByRole('group', { name: 'الصف 1' }));
    const add = async (kind: string) => {
      await userEvent.click(row.getAllByRole('button', { name: 'أضف عنصرًا' })[0]!);
      await userEvent.click(row.getByRole('button', { name: kind }));
    };
    const saved = async () => {
      await userEvent.click(screen.getByRole('button', { name: 'احفظ الهوية' }));
      await waitFor(() => expect(api.cms.look.save).toHaveBeenCalled());
      return vi.mocked(api.cms.look.save).mock.calls[0]![0].footer.rows[0]!.cells[0]!.items;
    };
    return { row, add, saved };
  };

  it('lists the licences, each its mark, number and link, and says which has no name', async () => {
    const { api } = await import('@/api/client');
    const { row, add, saved } = await footer();
    await add('التراخيص');
    await userEvent.click(row.getByRole('button', { name: 'أضف ترخيصًا' }));
    const first = within(row.getByRole('group', { name: 'الترخيص 1' }));
    await userEvent.type(first.getByLabelText('اسم الترخيص'), 'الهيئة العامة');
    await userEvent.type(first.getByLabelText('رقم الترخيص'), '10203040');
    await userEvent.click(first.getByRole('button', { name: /رابط التحقق/ }));
    await userEvent.click(await screen.findByRole('radio', { name: 'رابط آخر' }));
    await userEvent.type(screen.getByLabelText('الرابط'), 'https://licence.example.sa{Enter}');
    await userEvent.click(first.getByRole('button', { name: 'اختر صورة الترخيص' }));
    await userEvent.click(await screen.findByRole('button', { name: 'اختر mark.svg' }));
    expect(first.getByRole('button', { name: 'غيّر الصورة' })).toBeInTheDocument();
    await userEvent.click(row.getByRole('button', { name: 'أضف ترخيصًا' }));
    vi.mocked(api.cms.look.save).mockRejectedValue(
      new HttpError({
        status: 400,
        code: 'VALIDATION_ERROR',
        message: 'bad',
        errors: [
          {
            code: 'VALIDATION_ERROR',
            field: 'footer.rows.0.cells.0.items.1.licences.1.name.ar',
            message: 'bad',
          },
        ],
      }),
    );
    expect((await saved())[1]).toMatchObject({
      kind: 'licences',
      size: 'medium',
      licences: [
        {
          name: { ar: 'الهيئة العامة', en: null },
          number: '10203040',
          mediaId: mark.id,
          href: 'https://licence.example.sa',
        },
        { name: { ar: '' }, number: null, mediaId: null, href: null },
      ],
    });
    const second = within(row.getByRole('group', { name: 'الترخيص 2' }));
    await waitFor(() => expect(second.getByLabelText('اسم الترخيص')).toBeInvalid());
    expect(first.getByLabelText('اسم الترخيص')).toBeValid();
  });

  it('shows a place on Google Maps, and pictures in the order chosen', async () => {
    const { row, add, saved } = await footer();
    await add('خريطة قوقل');
    // The map, and the menu's links (there are none).
    expect(row.getAllByText('فاضي: ما راح يظهر حتى تعبّيه')).toHaveLength(2);
    await userEvent.type(
      row.getByLabelText('رابط الموقع على خرائط قوقل'),
      'https://maps.app.goo.gl/AbC',
    );
    expect(row.getByText(/تظهر الخريطة هنا بعد الحفظ/)).toBeInTheDocument();
    await userEvent.type(row.getByLabelText('العنوان مكتوبًا'), 'الرياض');
    expect(row.getAllByText('فاضي: ما راح يظهر حتى تعبّيه')).toHaveLength(1);
    await add('صور وشعارات');
    for (const name of ['mark.svg', 'pay.png']) {
      await userEvent.click(row.getByRole('button', { name: 'أضف صورة' }));
      await userEvent.click(await screen.findByRole('button', { name: `اختر ${name}` }));
    }
    await userEvent.click(row.getByRole('button', { name: 'انقل pay.png لأعلى' }));
    const [, map, images] = await saved();
    expect(map).toMatchObject({
      kind: 'map',
      map: { url: 'https://maps.app.goo.gl/AbC', address: { ar: 'الرياض' }, show: true },
    });
    expect(map).not.toHaveProperty('map.embed');
    expect(images!.images!.map((x) => x.mediaId)).toEqual([pay.id, mark.id]);
  });

  it('lets only who may change the site’s details change them from the footer', async () => {
    const { row, add } = await footer([
      'cms-look:view',
      'cms-look:update',
      'cms-seo:view',
      'cms-seo:update',
    ]);
    await add('تواصل معنا');
    expect(row.getByLabelText('البريد الإلكتروني')).toBeDisabled();
    expect(row.getByText('تراها هنا، وتعديلها لمن له صلاحية صفحتها.')).toBeInTheDocument();
    await add('ساعات العمل');
    expect(row.getByLabelText('العنوان فوقه')).toBeEnabled();
    expect(row.queryByText('تراها هنا، وتعديلها لمن له صلاحية صفحتها.')).toBeNull();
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
