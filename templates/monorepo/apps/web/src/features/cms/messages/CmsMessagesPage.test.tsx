import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CmsMessage } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { CmsMessagePage } from './CmsMessagePage';
import { CmsMessagesPage } from './CmsMessagesPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: { cms: { messages: { list: vi.fn(), get: vi.fn(), update: vi.fn(), remove: vi.fn() } } },
}));

const message = (over: Partial<CmsMessage> = {}): CmsMessage => ({
  id: 'msg1',
  name: 'سارة',
  email: null,
  mobile: '+966551234567',
  subject: 'استفسار عن الأسعار',
  body: 'أود معرفة الأسعار.',
  locale: 'ar',
  page: null,
  // rawasi:feature marketing
  source: null,
  // rawasi:end marketing
  readAt: null,
  createdAt: '2026-12-15T09:00:00Z',
  ...over,
});
const read = message({ readAt: '2026-12-16T09:00:00Z' });
const AT = { path: '/cms/messages/:id', at: '/cms/messages/msg1' };

describe('the contact messages', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    for (const f of Object.values(api.cms.messages)) vi.mocked(f).mockReset();
    vi.mocked(api.cms.messages.list).mockResolvedValue({
      data: [message()],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });
    vi.mocked(api.cms.messages.get).mockResolvedValueOnce(message()).mockResolvedValue(read);
    vi.mocked(api.cms.messages.update).mockResolvedValue(read);
  });

  it('are listed with what each is about, and asked for by whether they were read', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<CmsMessagesPage />);
    const row = (await screen.findByRole('rowheader', { name: /سارة/ })).closest('tr')!;
    expect(within(row).getByText('استفسار عن الأسعار')).toBeInTheDocument();
    expect(within(row).getByRole('link', { name: 'سارة' })).toHaveAttribute('href', AT.at);
    await userEvent.click(screen.getByRole('button', { name: 'جديدة' }));
    await waitFor(() =>
      expect(api.cms.messages.list).toHaveBeenLastCalledWith({ page: 1, limit: 20, status: 'new' }),
    );
  });

  it('from a page’s own form say which, a link to it for who may open it', async () => {
    const { api } = await import('@/api/client');
    const request = message({
      ...{ subject: null, body: '', page: { id: 'winter', title: 'عرض الشتاء' }, readAt: 'x' },
      ...{ mobile: '+971501234567' },
    });
    vi.mocked(api.cms.messages.list).mockResolvedValue({
      data: [request],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });
    renderScreen(<CmsMessagesPage />, { permissions: ['cms-messages:view'] });
    expect(await screen.findByText('من صفحة «عرض الشتاء»')).toBeInTheDocument();
    // Whoever may not see the pages is not asked to choose one of them.
    expect(screen.queryByText('كل الصفحات')).toBeNull();
    cleanup();

    vi.mocked(api.cms.messages.get).mockReset().mockResolvedValue(request);
    renderScreen(<CmsMessagePage />, AT);
    expect(
      await screen.findByRole('heading', { name: 'من صفحة «عرض الشتاء»' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'عرض الشتاء' })).toHaveAttribute(
      'href',
      '/cms/pages/winter',
    );
    expect(screen.getByText('لم يكتب شيئًا مع طلبه.')).toBeInTheDocument();
  });

  it('are read when opened, with a way to answer on WhatsApp', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<CmsMessagePage />, AT);
    expect(await screen.findByText('أود معرفة الأسعار.')).toBeInTheDocument();
    await waitFor(() =>
      expect(api.cms.messages.update).toHaveBeenCalledWith('msg1', { read: true }),
    );
    expect(screen.getByRole('link', { name: 'راسله على واتساب' })).toHaveAttribute(
      'href',
      'https://wa.me/966551234567',
    );
    expect(await screen.findByRole('button', { name: 'علّمها جديدة' })).toBeInTheDocument();
    expect(api.cms.messages.update).toHaveBeenCalledTimes(1);
  });

  // rawasi:feature marketing
  it('say where each came from, and are asked for by it', async () => {
    const { api } = await import('@/api/client');
    const from: NonNullable<CmsMessage['source']> = {
      ...{ channel: 'snapchat', utmSource: 'snapchat', utmMedium: 'paid_social' },
      ...{ utmCampaign: 'افتتاح-الدمام', utmTerm: null, utmContent: 'فيديو 15 ثانية' },
      ...{ referrer: null, landingPath: '/%D8%A7%D9%84%D8%B9%D8%B1%D8%B6' },
    };
    vi.mocked(api.cms.messages.list).mockResolvedValue({
      data: [message({ source: from }), message({ id: 'msg2', name: 'نورة' })],
      meta: { total: 2, page: 1, limit: 20, totalPages: 1 },
    });
    renderScreen(<CmsMessagesPage />);
    const row = async (name: RegExp) =>
      within((await screen.findByRole('rowheader', { name })).closest('tr')!);
    const told = await row(/سارة/);
    expect(told.getByText('سناب شات')).toBeInTheDocument();
    expect(told.getByText('افتتاح-الدمام')).toBeInTheDocument();
    expect((await row(/نورة/)).getByText('—')).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'القناة' }), 'واتساب');
    await waitFor(() =>
      expect(api.cms.messages.list).toHaveBeenLastCalledWith({
        ...{ page: 1, limit: 20, channel: 'whatsapp' },
      }),
    );
    cleanup();

    const opened = { ...read, source: from };
    vi.mocked(api.cms.messages.get).mockReset().mockResolvedValue(opened);
    renderScreen(<CmsMessagePage />, AT);
    const card = within(await screen.findByRole('region', { name: 'من أين جاء' }));
    expect(card.getByText('فيديو 15 ثانية')).toBeInTheDocument();
    // An address in its letters, as the browser shows it.
    expect(card.getByText('/العرض')).toBeInTheDocument();
    expect(card.queryByText('كلمة البحث')).not.toBeInTheDocument();
    cleanup();

    // Nobody said: there is no card to read.
    vi.mocked(api.cms.messages.get).mockResolvedValue({
      ...{ ...read, source: null },
    });
    renderScreen(<CmsMessagePage />, AT);
    expect(await screen.findByText('أود معرفة الأسعار.')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'من أين جاء' })).not.toBeInTheDocument();
  });
  // rawasi:end marketing

  it('stay as they are for someone who may only look', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<CmsMessagePage />, { ...AT, permissions: ['cms-messages:view'] });
    expect(await screen.findByText('أود معرفة الأسعار.')).toBeInTheDocument();
    expect(api.cms.messages.update).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'حذف' })).not.toBeInTheDocument();
  });
});
