import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  MySubscription,
  Page,
  Plan,
  Subscription,
  SubscriptionInvoice,
} from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { SubscriptionPage } from './SubscriptionPage';

vi.mock('@/api/client', async (original) => {
  const real = await original<typeof Client>();
  return {
    ...real,
    api: {
      subscriptions: {
        plans: vi.fn(),
        mine: vi.fn(),
        subscribe: vi.fn(),
        change: vi.fn(),
        cancel: vi.fn(),
        resume: vi.fn(),
        forgetCard: vi.fn(),
        invoices: vi.fn(),
        checkout: vi.fn(),
        confirm: vi.fn(),
      },
    },
  };
});

const plans: Plan[] = [
  {
    key: 'basic',
    name: { ar: 'الأساسية', en: 'Basic' },
    prices: [
      { interval: 'month', amount: 4_900 },
      { interval: 'year', amount: 49_000 },
    ],
    trialDays: 0,
    features: [],
    limits: { users: 5 },
  },
  {
    key: 'pro',
    name: { ar: 'الاحترافية', en: 'Pro' },
    prices: [{ interval: 'month', amount: 14_900 }],
    trialDays: 14,
    features: ['exports'],
    limits: {},
  },
];
const subscription: Subscription = {
  id: 's1',
  subscriberId: 'u1',
  plan: 'basic',
  interval: 'month',
  quantity: 1,
  status: 'active',
  anchor: '2027-01-31',
  periodStart: '2027-01-31',
  periodEnd: '2027-02-28',
  trialEnd: null,
  cancelAtPeriodEnd: false,
  endedOn: null,
  failedAttempts: 0,
  retryOn: null,
  pendingChange: null,
  discount: null,
  card: { provider: 'tap', brand: 'MADA', last4: '4242' },
  createdAt: '2027-01-31T09:00:00Z',
};
const invoice: SubscriptionInvoice = {
  id: 'i1',
  subscriptionId: 's1',
  reason: 'subscribe',
  lines: [],
  total: 4_900,
  vat: 639,
  status: 'open',
  attempts: 0,
  attention: null,
  createdAt: '2027-01-31T09:00:00Z',
  paidAt: null,
};
const none: MySubscription = { subscription: null, plan: null, openInvoice: null, access: false };
const page = (data: SubscriptionInvoice[]): Page<SubscriptionInvoice> => ({
  data,
  meta: { total: data.length, page: 1, limit: 20, totalPages: 1 },
});

describe('SubscriptionPage', () => {
  const assign = vi.fn();
  const location = window.location;

  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.subscriptions.plans).mockResolvedValue(plans);
    vi.mocked(api.subscriptions.mine).mockResolvedValue(none);
    vi.mocked(api.subscriptions.invoices).mockResolvedValue(page([invoice]));
    Object.defineProperty(window, 'location', { value: { ...location, assign }, writable: true });
  });
  afterEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(window, 'location', { value: location, writable: true });
  });

  it('offers the plans, and sends a new subscriber to pay the first invoice', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.subscriptions.subscribe).mockResolvedValue({
      subscription: { ...subscription, status: 'incomplete', card: null },
      invoice,
    });
    vi.mocked(api.subscriptions.checkout).mockResolvedValue({
      redirectUrl: 'https://pay.example/p1',
    });
    renderScreen(<SubscriptionPage />);

    expect(await screen.findByText('لا اشتراك للمنشأة بعد: اختر باقة لتبدأ.')).toBeInTheDocument();
    const basic = screen.getByRole('heading', { name: 'الأساسية' }).closest('li')!;
    expect(within(basic).getByText('49 ر.س / شهر')).toBeInTheDocument();
    expect(screen.getByText('أيام التجربة المجانية: 14')).toBeInTheDocument();
    expect(screen.getByText('التصدير')).toBeInTheDocument();

    await userEvent.click(within(basic).getByRole('button', { name: 'اشترك' }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith('https://pay.example/p1'));
    expect(api.subscriptions.subscribe).toHaveBeenCalledWith({
      plan: 'basic',
      interval: 'month',
      quantity: 1,
    });
    expect(api.subscriptions.checkout).toHaveBeenCalledWith('i1', { locale: 'ar' });
  });

  it('shows the plan, its next date, the kept card and the invoice to pay', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.subscriptions.mine).mockResolvedValue({
      subscription,
      plan: plans[0]!,
      openInvoice: invoice,
      access: true,
    });
    vi.mocked(api.subscriptions.cancel).mockResolvedValue({
      ...subscription,
      cancelAtPeriodEnd: true,
    });
    renderScreen(<SubscriptionPage />);

    const current = await screen.findByRole('region', { name: 'الأساسية' });
    expect(within(current).getByText('فعّال')).toBeInTheDocument();
    expect(within(current).getByText(/يتجدد في/)).toBeInTheDocument();
    expect(within(current).getByText('البطاقة المحفوظة: MADA •••• 4242')).toBeInTheDocument();
    expect(within(current).getByText('فاتورة بانتظار الدفع: 49 ر.س')).toBeInTheDocument();

    await userEvent.click(within(current).getByRole('button', { name: 'ألغِ الاشتراك' }));
    await userEvent.click(await screen.findByRole('button', { name: 'نعم، ألغِه' }));
    await waitFor(() => expect(api.subscriptions.cancel).toHaveBeenCalled());
    expect(await screen.findByText('سينتهي اشتراكك في نهاية الفترة.')).toBeInTheDocument();
  });

  it('asks the API about the payment once the payer is back from the gateway', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.subscriptions.confirm).mockResolvedValue({ ...invoice, status: 'paid' });
    renderScreen(<SubscriptionPage />, { path: '/subscription', at: '/subscription?invoice=i1' });

    expect(await screen.findByText('دُفعت الفاتورة. شكرًا لك.')).toBeInTheDocument();
    expect(api.subscriptions.confirm).toHaveBeenCalledTimes(1);
    expect(api.subscriptions.confirm).toHaveBeenCalledWith('i1');
  });

  it('offers nothing to change to someone who may only look', async () => {
    renderScreen(<SubscriptionPage />, { permissions: ['subscriptions:view'] });
    await screen.findByText('لا اشتراك للمنشأة بعد: اختر باقة لتبدأ.');
    expect(screen.queryByRole('button', { name: 'اشترك' })).not.toBeInTheDocument();
  });
});
