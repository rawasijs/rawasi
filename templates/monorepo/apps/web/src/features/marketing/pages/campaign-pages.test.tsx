import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  MarketingPage,
  MarketingPageNumbers,
  MarketingPageReport,
  MarketingPageRow,
} from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { CampaignPage } from './CampaignPage';
import { CampaignPagesPage } from './CampaignPagesPage';
import { CampaignsHomeCard } from './CampaignsHomeCard';
import { NewCampaignPage } from './NewCampaignPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    cms: { pages: { remove: vi.fn() }, links: { sources: vi.fn() } },
    marketing: {
      campaigns: { lookup: vi.fn() },
      pages: {
        ...{ list: vi.fn(), templates: vi.fn(), get: vi.fn(), create: vi.fn(), save: vi.fn() },
        ...{ duplicate: vi.fn(), release: vi.fn(), report: vi.fn() },
      },
    },
  },
}));

const numbers: MarketingPageNumbers = {
  ...{ visits: 1069, contacts: 17, leads: 52, applications: 0, purchases: 0, leadRate: 4.9 },
};
const nothing: MarketingPageNumbers = {
  ...{ visits: 0, contacts: 0, leads: 0, applications: 0, purchases: 0, leadRate: null },
};
const page = {
  id: 'p1',
  title: 'خصم الافتتاح',
  slug: 'opening',
  folder: null,
  path: '/opening',
  locale: 'ar',
  state: 'published',
  publishedAt: '2026-12-01T09:00:00Z',
  updatedAt: '2026-12-02T09:00:00Z',
  updatedBy: null,
  url: 'https://acme.sa/opening',
  campaign: 'افتتاح الدمام',
  audience: 'سكان الدمام',
} as unknown as MarketingPage;
const report: MarketingPageReport = {
  numbers,
  previous: nothing,
  days: [
    { day: '2026-12-01', ...nothing, visits: 500 },
    { day: '2026-12-02', ...nothing, visits: 569 },
  ],
  sources: [
    { ...numbers, visits: 591, leads: 39, channel: 'snapchat', campaign: 'افتتاح الدمام' },
    { ...numbers, visits: 95, leads: 13, channel: null, campaign: null },
  ],
};
const row: MarketingPageRow = { ...page, numbers };
const paged = <T,>(data: T[]) => ({
  data,
  meta: { total: data.length, page: 1, limit: 20, totalPages: 1 },
});

/** Where the screen led, and what it handed over. */
function Where() {
  const at = useLocation();
  return (
    <output data-testid="at">{`${at.pathname}${at.search} ${JSON.stringify(at.state)}`}</output>
  );
}
const at = () => screen.getByTestId('at').textContent;

describe('the campaigns’ pages', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    const { marketing, cms } = api;
    for (const f of Object.values(marketing.pages)) vi.mocked(f).mockReset();
    vi.mocked(cms.links.sources).mockResolvedValue(paged([]));
    vi.mocked(marketing.campaigns.lookup).mockResolvedValue(
      paged([{ id: 'الصيانة-السنوية', label: 'الصيانة السنوية' }]),
    );
    vi.mocked(marketing.pages.list).mockResolvedValue(paged([row]));
    vi.mocked(marketing.pages.templates).mockResolvedValue([
      {
        ...{ key: 'offer', name: 'عرض لفترة محدودة', purpose: 'السعر قبل العرض وبعده' },
        ...{ audience: 'من ينتظر عرضًا', sections: ['offer', 'form'] },
      },
      {
        ...{ key: 'soon', name: 'قريبًا', purpose: 'يجمع المهتمين' },
        ...{ audience: 'المهتمون', sections: ['form'] },
      },
    ]);
    vi.mocked(marketing.pages.get).mockResolvedValue(page);
    vi.mocked(marketing.pages.report).mockResolvedValue(report);
  });

  it('are listed with what each brought in the days chosen', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<CampaignPagesPage />);
    const row = (await screen.findByRole('rowheader', { name: /خصم الافتتاح/ })).closest('tr')!;
    expect(within(row).getByRole('link', { name: 'خصم الافتتاح' })).toHaveAttribute(
      'href',
      '/marketing/pages/p1',
    );
    expect(within(row).getByText('افتتاح الدمام · سكان الدمام')).toBeInTheDocument();
    for (const figure of ['1,069', '17', '52', '4.9%'])
      expect(within(row).getByText(figure)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '7 أيام' }));
    await waitFor(() =>
      expect(api.marketing.pages.list).toHaveBeenLastCalledWith({ page: 1, limit: 20, days: '7' }),
    );
  });

  it('start from a template, and open in the builder with the way back to their results', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.marketing.pages.create).mockResolvedValue({
      id: 'p2',
      title: 'خصم الشتاء',
    } as MarketingPage);
    renderScreen(
      <>
        <NewCampaignPage />
        <Where />
      </>,
      { path: ['/marketing/pages/new', '/cms/pages/:id'] },
    );
    await userEvent.click(await screen.findByRole('link', { name: /عرض لفترة محدودة/ }));
    expect(at()).toBe('/marketing/pages/new?template=offer null');
    // Its audience is the template's until they write their own.
    expect(screen.getByLabelText('الجمهور المستهدف')).toHaveAttribute(
      'placeholder',
      'من ينتظر عرضًا',
    );
    const create = () => screen.getByRole('button', { name: 'أنشئها وافتحها للتعديل' });
    await userEvent.click(create());
    expect(await screen.findByText('هذا الحقل مطلوب.')).toBeInTheDocument();
    expect(api.marketing.pages.create).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText('العنوان الرئيسي'), 'خصم الشتاء');
    // Another template keeps what was typed.
    await userEvent.click(screen.getByRole('link', { name: 'قالب آخر' }));
    await userEvent.click(screen.getByRole('link', { name: /قريبًا/ }));
    expect(screen.getByLabelText('العنوان الرئيسي')).toHaveValue('خصم الشتاء');

    await userEvent.click(screen.getByRole('button', { name: /^الحملة/ }));
    await userEvent.type(
      screen.getByRole('combobox', { name: 'ابحث، أو اكتب اسمًا جديدًا' }),
      'شتاء 2027',
    );
    await userEvent.click(
      await screen.findByRole('option', { name: 'حملة جديدة باسم «شتاء 2027»' }),
    );
    await userEvent.click(create());
    await waitFor(() =>
      expect(api.marketing.pages.create).toHaveBeenCalledWith({
        ...{ template: 'soon', title: 'خصم الشتاء', locale: 'ar', frame: 'minimal' },
        ...{ campaign: 'شتاء 2027', audience: undefined, slug: undefined },
      }),
    );
    await waitFor(() =>
      expect(at()).toBe('/cms/pages/p2 {"back":{"to":"/marketing/pages/p2","label":"خصم الشتاء"}}'),
    );
  });

  it('are not started by someone who may only read the pages', async () => {
    renderScreen(<NewCampaignPage />, { permissions: ['cms-pages:view'] });
    expect(await screen.findByText('لا تملك صلاحية لهذا.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /عرض لفترة محدودة/ })).not.toBeInTheDocument();
  });

  it('are on the home page with their numbers, or with the way to start one', async () => {
    const { api } = await import('@/api/client');
    const { unmount } = renderScreen(<CampaignsHomeCard />);
    expect(await screen.findByRole('link', { name: /خصم الافتتاح.*1,069.*52/ })).toHaveAttribute(
      'href',
      '/marketing/pages/p1',
    );
    unmount();
    vi.mocked(api.marketing.pages.list).mockResolvedValue(paged([]));
    renderScreen(<CampaignsHomeCard />);
    expect(await screen.findByRole('link', { name: 'صفحة حملة جديدة' })).toHaveAttribute(
      'href',
      '/marketing/pages/new',
    );
  });
});

describe('one campaign’s page', () => {
  const AT = { path: ['/marketing/pages/:id', '/marketing/pages'], at: '/marketing/pages/p1' };
  const open = (options: { permissions?: string[] } = {}) =>
    renderScreen(
      <>
        <CampaignPage />
        <Where />
      </>,
      { ...AT, ...options },
    );
  const link = async () => (await screen.findByTestId('campaign-link')).textContent;

  beforeEach(async () => {
    const { api } = await import('@/api/client');
    for (const f of Object.values(api.marketing.pages)) vi.mocked(f).mockReset();
    vi.mocked(api.marketing.pages.get).mockResolvedValue(page);
    vi.mocked(api.marketing.pages.report).mockResolvedValue(report);
    vi.mocked(api.cms.links.sources).mockResolvedValue(paged([]));
  });

  it('says what it brought and from where, its requests one press away', async () => {
    const { api } = await import('@/api/client');
    open();
    const total = await screen.findByRole('region', { name: 'مجمل الفترة' });
    expect(within(total).getByText('1,069')).toBeInTheDocument();
    // Nothing to compare with: it was not there before.
    expect(screen.queryByText('مقارنة بالفترة التي قبلها')).not.toBeInTheDocument();
    const sources = within(screen.getByRole('region', { name: 'من أين جاؤوا' }));
    const row = sources.getByRole('rowheader', { name: /سناب شات/ }).closest('tr')!;
    expect(within(row).getByText('39 (4.9%)')).toBeInTheDocument();
    expect(sources.getByRole('rowheader', { name: /غير معروف/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'طلبات هذه الصفحة' })).toHaveAttribute(
      'href',
      '/cms/messages?pageId=p1',
    );
    await userEvent.click(screen.getByRole('button', { name: '90 يومًا' }));
    await waitFor(() =>
      expect(api.marketing.pages.report).toHaveBeenLastCalledWith('p1', { days: 90 }),
    );
  });

  it('says what is next while nobody can have seen it', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.marketing.pages.get).mockResolvedValue({ ...page, state: 'draft' });
    vi.mocked(api.marketing.pages.report).mockResolvedValue({
      ...{ numbers: nothing, previous: nothing, days: [], sources: [] },
    });
    open();
    expect(await screen.findByText(/^الصفحة لم تُنشر بعد/)).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'مجمل الفترة' })).not.toBeInTheDocument();
    expect(screen.getByText('انشر الصفحة قبل أن تشارك رابطها.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'اعرضها في الموقع' })).not.toBeInTheDocument();
  });

  it('gives a link for each place it is shared in, with the campaign’s name in it', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.marketing.pages.get).mockResolvedValue({ ...page, campaign: null });
    vi.mocked(api.marketing.campaigns.lookup).mockResolvedValue(
      paged([{ id: 'الصيانة-السنوية', label: 'الصيانة السنوية' }]),
    );
    open();
    expect(await link()).toBe('https://acme.sa/opening?utm_source=snapchat&utm_medium=paid_social');
    expect(screen.getByText(/^أضف اسم الحملة/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'مطبوعات' }));
    expect(await link()).toBe('https://acme.sa/opening?utm_source=print&utm_medium=qr');
    // The one being chosen, before it is saved too.
    await userEvent.click(screen.getByRole('button', { name: /^الحملة/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'الصيانة السنوية' }));
    expect(await link()).toContain('utm_campaign=الصيانة-السنوية');
    expect(screen.queryByText(/^أضف اسم الحملة/)).not.toBeInTheDocument();
    vi.mocked(api.marketing.pages.save).mockResolvedValue({ ...page, campaign: 'الصيانة السنوية' });
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    await waitFor(() =>
      expect(api.marketing.pages.save).toHaveBeenCalledWith('p1', {
        ...{ campaign: 'الصيانة السنوية', audience: 'سكان الدمام' },
      }),
    );
  });

  it('is copied for another audience, the copy opened', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.marketing.pages.duplicate).mockResolvedValue({ id: 'p9' } as MarketingPage);
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'انسخ الصفحة' }));
    await waitFor(() => expect(at()).toBe('/marketing/pages/p9 null'));
    expect(api.marketing.pages.duplicate).toHaveBeenCalledWith('p1');
  });

  it('goes back among the site’s own pages, once that is said and agreed to', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.marketing.pages.release).mockResolvedValue(undefined);
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'أعدها إلى صفحات الموقع' }));
    expect(screen.getByText(/^تبقى في الموقع كما هي وعلى رابطها/)).toBeInTheDocument();
    expect(api.marketing.pages.release).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'نعم، أعدها' }));
    await waitFor(() => expect(at()).toBe('/marketing/pages null'));
    expect(api.marketing.pages.release).toHaveBeenCalledWith('p1');
  });

  it('is only read by someone who may not change pages', async () => {
    open({ permissions: ['cms-pages:view'] });
    expect(await screen.findByRole('region', { name: 'مجمل الفترة' })).toBeInTheDocument();
    expect(screen.getByLabelText('الجمهور المستهدف')).toBeDisabled();
    for (const name of ['حذف', 'انسخ الصفحة', 'أعدها إلى صفحات الموقع'])
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'طلبات هذه الصفحة' })).not.toBeInTheDocument();
    // Sharing it is not changing it.
    expect(screen.getByRole('button', { name: 'انسخ الرابط' })).toBeEnabled();
  });
});
