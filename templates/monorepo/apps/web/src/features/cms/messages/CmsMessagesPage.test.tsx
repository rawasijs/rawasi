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
  api: {
    cms: { messages: { list: vi.fn(), get: vi.fn(), update: vi.fn(), remove: vi.fn() } },
    // rawasi:feature follow-ups
    followUps: { get: vi.fn(), entries: vi.fn() },
    // rawasi:end follow-ups
  },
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
  form: null,
  answers: [],
  // rawasi:feature follow-ups
  followUp: { assignee: null, dueOn: null, isLate: false, doneAt: null },
  // rawasi:end follow-ups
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
    // rawasi:feature follow-ups
    vi.mocked(api.followUps.get).mockResolvedValue({
      ...{ entityType: 'cms-messages', entityId: 'msg1', page: '/cms/messages/msg1' },
      ...{ assignee: { id: 'u2', name: 'نورة', isActive: true }, dueOn: null, doneAt: null },
      ...{ isLate: false, subject: null, openedAt: null },
    });
    vi.mocked(api.followUps.entries).mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 10, totalPages: 0 },
    });
    // rawasi:end follow-ups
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

  it('that answer a form of the staff’s show each answer under what it was asked', async () => {
    const { api } = await import('@/api/client');
    const request = message({
      ...{
        subject: null,
        body: 'المدينة: أبها',
        form: { id: 'f1', name: 'طلب صيانة' },
        readAt: 'x',
      },
      answers: [
        { field: 'city', kind: 'text', label: 'المدينة', value: 'أبها' },
        { field: 'mobile', kind: 'mobile', label: 'الجوال', value: '+966551234567' },
      ],
    });
    vi.mocked(api.cms.messages.get).mockReset().mockResolvedValue(request);
    renderScreen(<CmsMessagePage />, AT);
    expect(await screen.findByRole('heading', { name: 'طلب صيانة' })).toBeInTheDocument();
    const text = screen.getByLabelText('نص الرسالة');
    expect(
      within(text)
        .getAllByRole('term')
        .map((x) => x.textContent),
    ).toEqual(['المدينة', 'الجوال']);
    expect(within(text).getByText('أبها')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'طلب صيانة' })).toHaveAttribute(
      'href',
      '/cms/forms/f1',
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
    expect(screen.getByRole('link', { name: 'راسل سارة على واتساب' })).toHaveAttribute(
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
    // The campaign as people call it, not as its link had to write it.
    expect(told.getByText('افتتاح الدمام')).toBeInTheDocument();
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
    expect(card.getByText('افتتاح الدمام')).toBeInTheDocument();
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
  // rawasi:feature follow-ups

  it('say who goes back to each and when, on the list and on its own page', async () => {
    const { api } = await import('@/api/client');
    const followUp: CmsMessage['followUp'] = {
      ...{ assignee: { id: 'u2', name: 'نورة', isActive: true }, dueOn: null },
      ...{ isLate: false, doneAt: null },
    };
    vi.mocked(api.cms.messages.list).mockResolvedValue({
      data: [message({ followUp }), message({ id: 'msg2', name: 'فهد' })],
      meta: { total: 2, page: 1, limit: 20, totalPages: 1 },
    });
    renderScreen(<CmsMessagesPage />);
    const row = async (name: RegExp) =>
      within((await screen.findByRole('rowheader', { name })).closest('tr')!);
    expect((await row(/سارة/)).getByText('نورة')).toBeInTheDocument();
    expect((await row(/فهد/)).getByText('بلا مسؤول')).toBeInTheDocument();
    cleanup();

    renderScreen(<CmsMessagePage />, AT);
    const card = within(await screen.findByRole('region', { name: 'المتابعة' }));
    expect(await card.findByRole('button', { name: /نورة/ })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'أضف ملاحظة' })).toBeInTheDocument();
    const record = { entityType: 'cms-messages', entityId: 'msg1' };
    expect(api.followUps.get).toHaveBeenCalledWith(record);
    cleanup();

    // Whoever may not see the follow-ups reads the message alone, and is asked for none.
    vi.mocked(api.followUps.get).mockClear();
    renderScreen(<CmsMessagePage />, { ...AT, permissions: ['cms-messages:view'] });
    expect(await screen.findByText('أود معرفة الأسعار.')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'المتابعة' })).not.toBeInTheDocument();
    expect(api.followUps.get).not.toHaveBeenCalled();
  });
  // rawasi:end follow-ups

  it('stay as they are for someone who may only look', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<CmsMessagePage />, { ...AT, permissions: ['cms-messages:view'] });
    expect(await screen.findByText('أود معرفة الأسعار.')).toBeInTheDocument();
    expect(api.cms.messages.update).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'حذف' })).not.toBeInTheDocument();
  });
});
