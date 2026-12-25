import { HttpError } from '@rawasi/http';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CampaignResults, MarketingReport, MarketingResults } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { MarketingReportPage } from './MarketingReportPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: { marketing: { report: vi.fn(), campaigns: { list: vi.fn() } } },
}));

const results: MarketingResults = {
  visits: 400,
  contacts: 30,
  leads: 20,
  applications: 0,
  purchases: 0,
  revenue: 0,
  spend: 200_000,
  clicks: 350,
  leadRate: 5,
  costPerLead: 10_000,
  returnOnSpend: null,
};
const day = (n: number, visits: number, leads: number) => ({
  ...{ day: `2026-12-${n}`, visits, leads, contacts: 0 },
  ...{ applications: 0, purchases: 0, revenue: 0, spend: 0, clicks: 0 },
});
const report: MarketingReport = {
  total: results,
  previous: {
    ...results,
    ...{ visits: 200, leads: 40, leadRate: 20, spend: 100_000, costPerLead: 5000 },
  },
  channels: [
    { ...results, channel: 'snapchat' },
    { ...results, channel: null, spend: 0, costPerLead: null },
  ],
  days: [day(13, 250, 12), day(14, 140, 8), day(15, 10, 0)],
};
const campaign: CampaignResults = {
  ...results,
  key: 'افتتاح-الدمام',
  name: 'افتتاح الدمام',
  channels: [
    { ...results, channel: 'snapchat', leads: 15 },
    { ...results, channel: 'whatsapp', leads: 5 },
  ],
  pages: [{ id: 'p1', title: 'خصم الافتتاح' }],
};
const listed = (data: CampaignResults[]) => ({
  data,
  meta: { total: data.length, page: 1, limit: 20, totalPages: 1 },
});

describe('the marketing report', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ now: new Date('2026-12-15T09:00:00Z'), toFake: ['Date'] });
    const { api } = await import('@/api/client');
    vi.mocked(api.marketing.report).mockReset().mockResolvedValue(report);
    vi.mocked(api.marketing.campaigns.list)
      .mockReset()
      .mockResolvedValue(listed([campaign]));
  });
  afterEach(() => vi.useRealTimers());

  it('says what came, what it cost, and whether that is better than before', async () => {
    renderScreen(<MarketingReportPage />);
    const total = within(await screen.findByRole('region', { name: 'مجمل الفترة' }));
    const of = (name: string) => total.getByText(name).closest('div')!;
    expect(of('الزيارات')).toHaveTextContent('400');
    expect(within(of('الزيارات')).getByText('أعلى بـ 100%')).toHaveClass('text-brand');
    expect(within(of('الطلبات')).getByText('أقل بـ 50%')).toHaveClass('text-danger');
    // A rate is said as it was: «أقل بـ 75%» of one would be read as so many in each hundred.
    expect(within(of('نسبة من طلب')).getByText('كانت 20%')).toHaveClass('text-danger');
    // Spending more is neither; paying more for each request is not good news.
    expect(of('الإنفاق')).toHaveTextContent('2,000ر.س');
    expect(within(of('الإنفاق')).getByText('أعلى بـ 100%')).toHaveClass('text-muted');
    expect(within(of('تكلفة الطلب')).getByText('أعلى بـ 100%')).toHaveClass('text-danger');
    // Nothing was ever paid through the app: there is no nought to read.
    expect(total.queryByText('الإيراد المحصّل')).not.toBeInTheDocument();
  });

  it('draws one measure day by day, today by its name, and holds them all in a table', async () => {
    renderScreen(<MarketingReportPage />);
    const card = within(await screen.findByRole('region', { name: 'يومًا بيوم' }));
    expect(card.getByRole('img', { name: 'الزيارات يومًا بيوم، والمجموع 400' })).toBeInTheDocument();
    // It is lower only because it is not over.
    expect(card.getByText('10 · اليوم')).toBeInTheDocument();
    await userEvent.click(card.getByRole('radio', { name: 'الطلبات' }));
    expect(card.getByRole('img', { name: 'الطلبات يومًا بيوم، والمجموع 20' })).toBeInTheDocument();
    const latest = card.getByRole('rowheader', { name: '15 ديسمبر 2026', hidden: true });
    expect(latest.closest('tr')!.rowIndex).toBe(1);
  });

  it('counts each channel, its requests one press away for who may read them', async () => {
    const { unmount } = renderScreen(<MarketingReportPage />);
    const channels = async () => within(await screen.findByRole('region', { name: 'القنوات' }));
    let table = await channels();
    expect(table.getByRole('link', { name: 'سناب شات' })).toHaveAttribute(
      'href',
      '/cms/messages?channel=snapchat',
    );
    const unknown = table.getByRole('rowheader', { name: 'غير معروف' }).closest('tr')!;
    // Nothing was spent there: no cost to compare, not a cost of nothing.
    expect(within(unknown).getAllByText('—')).toHaveLength(2);
    expect(table.queryByRole('columnheader', { name: 'المدفوعات' })).not.toBeInTheDocument();
    unmount();

    renderScreen(<MarketingReportPage />, { permissions: ['marketing:view'] });
    table = await channels();
    expect(table.getByText('سناب شات')).toBeInTheDocument();
    expect(table.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'سجّل إنفاقًا' })).not.toBeInTheDocument();
  });

  it('opens a campaign into its channels, and leads to its page', async () => {
    renderScreen(<MarketingReportPage />);
    const table = within(screen.getByRole('region', { name: 'الحملات' }));
    expect(await table.findByRole('link', { name: 'خصم الافتتاح' })).toHaveAttribute(
      'href',
      '/marketing/pages/p1',
    );
    expect(table.queryByRole('rowheader', { name: 'واتساب' })).not.toBeInTheDocument();
    await userEvent.click(table.getByRole('button', { name: 'سناب شات، واتساب' }));
    const row = table.getByRole('rowheader', { name: 'واتساب' }).closest('tr')!;
    expect(within(row).getByText('5 (5%)')).toBeInTheDocument();
  });

  it('asks for the days in the address, the campaigns with them, and for others', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<MarketingReportPage />, { at: '/?from=2026-01-01&to=2026-01-31' });
    await waitFor(() =>
      expect(api.marketing.report).toHaveBeenCalledWith({ from: '2026-01-01', to: '2026-01-31' }),
    );
    expect(api.marketing.campaigns.list).toHaveBeenLastCalledWith({
      ...{ from: '2026-01-01', to: '2026-01-31', page: 1, limit: 20 },
    });
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'القناة' }), 'سناب شات');
    await waitFor(() =>
      expect(api.marketing.campaigns.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ channel: 'snapchat', from: '2026-01-01' }),
      ),
    );
    // Another period keeps the channel being read.
    await userEvent.click(screen.getByRole('button', { name: '7 أيام' }));
    await waitFor(() =>
      expect(api.marketing.report).toHaveBeenLastCalledWith({
        from: '2026-12-09',
        to: '2026-12-15',
      }),
    );
    expect(api.marketing.campaigns.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ channel: 'snapchat', from: '2026-12-09', to: '2026-12-15' }),
    );
  });

  it('says when it could not be read, and reads it again', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.marketing.report).mockRejectedValueOnce(
      new HttpError({ status: 0, code: 'NETWORK', message: 'offline' }),
    );
    renderScreen(<MarketingReportPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'أعد المحاولة' }));
    expect(await screen.findByRole('region', { name: 'مجمل الفترة' })).toBeInTheDocument();
  });
});
