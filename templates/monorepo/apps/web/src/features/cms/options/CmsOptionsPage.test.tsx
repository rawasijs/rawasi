import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpError } from '@rawasi/http';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CmsOptions, CmsSettings } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { CmsOptionsPage } from './CmsOptionsPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    cms: {
      options: { get: vi.fn(), save: vi.fn() },
      settings: { get: vi.fn() },
      forms: { lookup: vi.fn() },
    },
  },
}));

const options: CmsOptions = {
  pages: [
    { key: 'blog', enabled: true, title: null, intro: null },
    { key: 'contact', enabled: true, title: { ar: 'راسلنا', en: null }, intro: null },
    { key: 'search', enabled: false, title: null, intro: null },
  ],
  buttons: { whatsapp: { enabled: true, label: null, message: null } },
  closed: { enabled: false, title: null, text: null },
  contact: { formId: null },
};
const settings: CmsSettings = {
  name: { ar: 'رواسي', en: null },
  tagline: null,
  description: null,
  address: null,
  logo: null,
  homePage: null,
  email: null,
  phone: null,
  whatsapp: null,
  social: {},
  offices: [],
  siteUrl: 'https://acme.sa',
  updatedAt: null,
};

describe('the site’s options', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.options.get).mockResolvedValue(options);
    vi.mocked(api.cms.options.save)
      .mockReset()
      .mockImplementation((v) => Promise.resolve(v));
    vi.mocked(api.cms.settings.get).mockResolvedValue(settings);
  });

  it('closes a page and writes another’s words, over what the site says by itself', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<CmsOptionsPage />, { path: '/cms/options' });
    const pages = await screen.findByRole('region', { name: 'الصفحات الجاهزة' });
    expect(within(pages).getByText('راسلنا')).toBeInTheDocument();
    expect(
      await within(pages).findByRole('link', { name: 'افتح «المدونة» في الموقع' }),
    ).toHaveAttribute('href', 'https://acme.sa/blog');
    // A page visitors do not see has nothing to open.
    expect(within(pages).queryByRole('link', { name: /البحث/ })).not.toBeInTheDocument();
    await userEvent.click(within(pages).getByRole('switch', { name: '«المدونة» مفتوحة للزوار' }));
    await userEvent.click(within(pages).getAllByRole('button', { name: 'النصوص' })[1]!);
    const intro = screen.getByLabelText('المقدمة');
    expect(intro).toHaveAttribute('placeholder', 'اكتب رسالتك، ونرد عليك في أقرب وقت.');
    await userEvent.type(intro, 'نرد خلال يوم.');

    // Someone else closed the site meanwhile: only what was changed here goes over it.
    const theirs = { ...options, closed: { ...options.closed, enabled: true } };
    vi.mocked(api.cms.options.get).mockResolvedValue(theirs);
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    await waitFor(() =>
      expect(api.cms.options.save).toHaveBeenCalledWith({
        ...theirs,
        pages: [
          { key: 'blog', enabled: false, title: null, intro: null },
          {
            key: 'contact',
            enabled: true,
            title: { ar: 'راسلنا', en: null },
            intro: { ar: 'نرد خلال يوم.', en: null },
          },
          { key: 'search', enabled: false, title: null, intro: null },
        ],
      }),
    );
    expect(await screen.findByText('حُفظت الخيارات، وظهرت في الموقع.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'احفظ' })).not.toBeInTheDocument();
    expect(await screen.findByText('الموقع مغلق')).toBeInTheDocument();
  });

  it('says when the button has no number to open, and hides its words while it is off', async () => {
    renderScreen(<CmsOptionsPage />);
    const button = await screen.findByRole('region', { name: 'زر واتساب' });
    expect(
      await within(button).findByText(/لا يظهر الزر حتى تضيف رقم واتساب للموقع/),
    ).toBeInTheDocument();
    expect(within(button).getByRole('link', { name: 'أضف الرقم' })).toHaveAttribute(
      'href',
      '/cms/settings',
    );
    expect(within(button).getByLabelText('نص الزر')).toHaveAttribute('placeholder', 'تواصل معنا');
    await userEvent.click(within(button).getByRole('switch'));
    expect(within(button).queryByLabelText('نص الزر')).not.toBeInTheDocument();
  });

  it('opens a page’s words where the API refused one, and shows them only to look at', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.options.save).mockRejectedValue(
      new HttpError({
        status: 400,
        code: 'VALIDATION_FAILED',
        message: '',
        errors: [{ code: 'VALIDATION_FAILED', field: 'pages.0.title.ar', message: 'مطلوب' }],
      }),
    );
    const { unmount } = renderScreen(<CmsOptionsPage />);
    const open = await screen.findAllByRole('button', { name: 'النصوص' });
    await userEvent.click(open[0]!);
    await userEvent.type(screen.getByLabelText('العنوان بالإنجليزية'), 'News');
    await userEvent.click(open[0]!);
    expect(screen.queryByLabelText('العنوان')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    expect(await screen.findByLabelText('العنوان')).toBeInvalid();
    unmount();

    renderScreen(<CmsOptionsPage />, { permissions: ['cms-options:view'] });
    for (const toggle of await screen.findAllByRole('switch')) expect(toggle).toBeDisabled();
  });

  it('puts a form of the staff’s on the contact page', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.forms.lookup).mockResolvedValue({
      data: [{ id: 'f1', name: 'طلب صيانة' }],
      meta: { total: 1, page: 1, limit: 15, totalPages: 1 },
    });
    renderScreen(<CmsOptionsPage />, { path: '/cms/options' });
    const pages = await screen.findByRole('region', { name: 'الصفحات الجاهزة' });
    await userEvent.click(within(pages).getAllByRole('button', { name: 'النصوص' })[1]!);
    await userEvent.click(within(pages).getByRole('button', { name: 'النموذج نموذج الموقع' }));
    await userEvent.click(await screen.findByRole('option', { name: 'طلب صيانة' }));
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    await waitFor(() =>
      expect(api.cms.options.save).toHaveBeenCalledWith({ ...options, contact: { formId: 'f1' } }),
    );
  });
});
