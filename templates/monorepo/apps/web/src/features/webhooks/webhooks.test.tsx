import type { Webhook } from '@starter/api-types';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { DeliveriesPage } from './DeliveriesPage';
import { WebhookPage } from './WebhookPage';
import { WebhooksPage } from './WebhooksPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    webhooks: {
      ...{ kinds: vi.fn(), list: vi.fn(), get: vi.fn(), create: vi.fn(), update: vi.fn() },
      ...{ remove: vi.fn(), newSecret: vi.fn(), test: vi.fn(), deliveries: vi.fn() },
      again: vi.fn(),
    },
  },
}));

const hook: Webhook = {
  ...{ id: 'w1', name: 'نظام المحاسبة', url: 'https://other.test/hook', isActive: true },
  ...{ events: ['payment-links.paid'], pausedAt: null, createdAt: '2026-12-30T09:00:00.000Z' },
};
const meta = { total: 1, page: 1, limit: 20, totalPages: 1 };
const mocked = async () => vi.mocked((await import('@/api/client')).api.webhooks, { deep: true });

describe('webhooks', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    (await mocked()).kinds.mockResolvedValue([
      {
        ...{ resource: 'payment-links', label: 'روابط الدفع' },
        events: [
          { name: 'payment-links.paid', label: 'وصل المبلغ' },
          { name: 'payment-links.refunded', label: 'أُعيد المبلغ' },
        ],
      },
    ]);
  });
  const open = (at = '/webhooks/w1', permissions?: string[]) =>
    renderScreen(<WebhookPage />, { path: ['/webhooks/new', '/webhooks/:id'], at, permissions });

  it('lists the systems, and says which the app turned off', async () => {
    (await mocked()).list.mockResolvedValue({
      ...{ data: [{ ...hook, isActive: false, pausedAt: '2026-12-30T10:00:00.000Z' }], meta },
    });
    renderScreen(<WebhooksPage />, { path: '/webhooks' });
    expect(await screen.findByText('نظام المحاسبة')).toBeInTheDocument();
    expect(screen.getByText('أوقفه التطبيق')).toBeInTheDocument();
  });

  it('adds one, told of what is picked, and shows its secret once', async () => {
    const api = await mocked();
    api.create.mockResolvedValue({ ...hook, secret: 'whsec_abc' });
    open('/webhooks/new');
    await userEvent.type(await screen.findByLabelText('اسم النظام'), 'نظام المحاسبة');
    await userEvent.type(screen.getByLabelText('العنوان الذي يستقبل'), 'other.test');
    await userEvent.click(screen.getByRole('button', { name: 'أضف نظامًا' }));
    expect(await screen.findByText('اكتب عنوانًا يبدأ بـ https://')).toBeInTheDocument();
    expect(screen.getByText('اختر حدثًا واحدًا على الأقل.')).toBeInTheDocument();
    const url = screen.getByLabelText('العنوان الذي يستقبل');
    await userEvent.clear(url);
    await userEvent.type(url, 'https://other.test/hook');
    await userEvent.click(screen.getByLabelText('وصل المبلغ'));
    await userEvent.click(screen.getByRole('button', { name: 'أضف نظامًا' }));
    expect(await screen.findByText('whsec_abc')).toBeInTheDocument();
    expect(api.create).toHaveBeenCalledWith({
      ...{ name: 'نظام المحاسبة', url: 'https://other.test/hook' },
      events: ['payment-links.paid'],
    });
  });

  it('tries it, and says in words why it did not arrive', async () => {
    const api = await mocked();
    api.get.mockResolvedValue(hook);
    api.test.mockResolvedValue({ ok: false, statusCode: 500, problem: 'http_500' });
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'أرسل تجربة' }));
    expect(await screen.findByText('لم تصل: رد بخطأ 500')).toBeInTheDocument();
    api.newSecret.mockResolvedValue({ ...hook, secret: 'whsec_new' });
    await userEvent.click(screen.getByRole('button', { name: 'مفتاح جديد' }));
    await userEvent.click(await screen.findByRole('button', { name: 'نعم، أنشئ جديدًا' }));
    expect(await screen.findByText('whsec_new')).toBeInTheDocument();
  });

  it('changes nothing for whoever may only look', async () => {
    (await mocked()).get.mockResolvedValue(hook);
    open('/webhooks/w1', ['webhooks:view']);
    expect(await screen.findByLabelText('وصل المبلغ')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'أرسل تجربة' })).not.toBeInTheDocument();
  });

  it('shows what it was sent, and sends one again', async () => {
    const api = await mocked();
    api.get.mockResolvedValue(hook);
    api.deliveries.mockResolvedValue({
      data: [
        {
          ...{ id: 'd1', event: 'payment-links.paid', status: 'failed', attempts: 6 },
          ...{ nextAttemptAt: null, statusCode: null, problem: 'timeout', durationMs: 10_000 },
          createdAt: '2026-12-30T09:00:00.000Z',
        },
      ],
      meta,
    });
    renderScreen(<DeliveriesPage />, {
      ...{ path: '/webhooks/:id/deliveries', at: '/webhooks/w1/deliveries' },
    });
    expect(await screen.findByText('روابط الدفع: وصل المبلغ')).toBeInTheDocument();
    expect(screen.getByText('لم يرد خلال 10 ثوانٍ')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'أعد إرساله' }));
    expect(api.again).toHaveBeenCalledWith('w1', 'd1');
  });
});
