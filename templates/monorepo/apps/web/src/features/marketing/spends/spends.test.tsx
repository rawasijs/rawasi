import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MarketingSpend } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { spendCheck, spendStart } from './spend';
import { SpendPage } from './SpendPage';
import { SpendsPage } from './SpendsPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    // rawasi:feature attachments
    attachments: { list: vi.fn(() => Promise.resolve([])) },
    // rawasi:end attachments
    marketing: {
      campaigns: { lookup: vi.fn() },
      spends: { list: vi.fn(), get: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() },
    },
  },
}));

const spend: MarketingSpend = {
  id: 's1',
  channel: 'snapchat',
  campaign: 'افتتاح الدمام',
  startsOn: '2026-11-29',
  endsOn: '2026-12-24',
  amount: 554_667,
  clicks: 638,
  impressions: 36_642,
  note: null,
  createdAt: '2026-12-01T09:00:00Z',
  updatedAt: '2026-12-01T09:00:00Z',
};

describe('what is written down of an advert’s bill', () => {
  const typed = {
    ...spendStart(spend),
    ...{ amount: '٥٬٥٤٦٫٦٧', clicks: '٦٣٨', impressions: '36,642', note: '  ' },
  };

  it('is sent in halalas and numbers, whatever digits it was typed in', () => {
    expect(spendCheck(typed)).toEqual({
      errors: {},
      body: {
        ...{ channel: 'snapchat', campaign: 'افتتاح الدمام', amount: 554_667 },
        ...{ startsOn: '2026-11-29', endsOn: '2026-12-24' },
        ...{ clicks: 638, impressions: 36_642, note: null },
      },
    });
    // What the platform shows is optional: not known is not nought.
    expect(spendCheck({ ...typed, clicks: '', impressions: ' ' }).body).toMatchObject({
      ...{ clicks: null, impressions: null },
    });
  });

  it('is refused with the reason under its field', () => {
    const errorsOf = (over: Partial<typeof typed>) => spendCheck({ ...typed, ...over }).errors;
    expect(errorsOf({ channel: '', amount: '' })).toEqual({
      ...{ channel: 'common.required', amount: 'common.required' },
    });
    expect(errorsOf({ amount: '0' })).toEqual({ amount: 'common.invalidAmount' });
    expect(errorsOf({ endsOn: '2026-11-28' })).toEqual({
      endsOn: 'marketing.spends.endsBeforeStart',
    });
    expect(errorsOf({ startsOn: '' })).toEqual({ startsOn: 'common.required' });
    expect(errorsOf({ clicks: 'كثير' })).toEqual({ clicks: 'common.invalidNumber' });
  });
});

describe('what was spent on adverts', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ now: new Date('2026-12-15T09:00:00Z'), toFake: ['Date'] });
    const { api } = await import('@/api/client');
    const { campaigns, spends } = api.marketing;
    for (const f of Object.values(spends)) vi.mocked(f).mockReset();
    vi.mocked(campaigns.lookup).mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 15, totalPages: 0 },
    });
    vi.mocked(spends.list).mockResolvedValue({
      data: [spend],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });
    vi.mocked(spends.get).mockResolvedValue(spend);
  });
  afterEach(() => vi.useRealTimers());

  it('is listed by channel and campaign, over which days', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<SpendsPage />, { path: '/marketing/spends' });
    const row = (await screen.findByRole('rowheader', { name: /سناب شات/ })).closest('tr')!;
    expect(within(row).getByRole('link', { name: 'سناب شات' })).toHaveAttribute(
      'href',
      '/marketing/spends/s1',
    );
    for (const text of ['افتتاح الدمام', '29 نوفمبر – 24 ديسمبر 2026', '5,546.67 ر.س', '36,642'])
      expect(within(row).getByText(text)).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'القناة' }), 'تيك توك');
    await waitFor(() =>
      expect(api.marketing.spends.list).toHaveBeenLastCalledWith({
        ...{ page: 1, limit: 20, channel: 'tiktok' },
      }),
    );
  });

  it('is written down for today and a campaign named here for the first time', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.marketing.spends.create).mockResolvedValue(spend);
    renderScreen(<SpendPage />, { path: ['/marketing/spends/new', '/marketing/spends/:id'] });
    await userEvent.selectOptions(screen.getByLabelText('القناة'), 'سناب شات');
    await userEvent.type(screen.getByLabelText('المبلغ'), '1500');
    await userEvent.click(screen.getByRole('button', { name: /^الحملة/ }));
    await userEvent.type(screen.getByRole('combobox', { name: /^ابحث/ }), 'شتاء');
    await userEvent.click(await screen.findByRole('option', { name: 'حملة جديدة باسم «شتاء»' }));
    await userEvent.click(screen.getByRole('button', { name: 'سجّل إنفاقًا' }));
    await waitFor(() =>
      expect(api.marketing.spends.create).toHaveBeenCalledWith({
        ...{ channel: 'snapchat', campaign: 'شتاء', amount: 150_000 },
        ...{ startsOn: '2026-12-15', endsOn: '2026-12-15' },
        ...{ clicks: null, impressions: null, note: null },
      }),
    );
    // Kept, it says what each click cost.
    expect(await screen.findByText('8.69 ر.س')).toBeInTheDocument();
  });
});
