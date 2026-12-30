import type { ChatSettings, VisitorChat } from '@starter/api-types';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { ChatSettingsPage } from './ChatSettingsPage';
import { VisitorChatPage } from './VisitorChatPage';
import { VisitorChatsPage } from './VisitorChatsPage';
import { plain } from './words';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: { visitorChat: { settings: vi.fn(), saveSettings: vi.fn(), list: vi.fn(), get: vi.fn() } },
}));
const settings: ChatSettings = {
  enabled: false,
  name: { ar: 'المساعد', en: 'Assistant' },
  greeting: { ar: 'أهلًا', en: 'Hi' },
  suggestions: { ar: ['ماذا تقدمون؟'], en: [] },
  instructions: '',
  handover: 'إذا طلب شخصًا',
  askAfter: 3,
  thanks: { ar: 'شكرًا', en: 'Thanks' },
  offerWhatsapp: true,
  questionsPerChat: 20,
  questionsPerVisitor: 40,
  questionsPerDay: 500,
  hasModel: false,
};
const chat: VisitorChat = {
  id: 'c1',
  title: 'هل عندكم توصيل؟',
  locale: 'ar',
  page: '/%D8%A7%D9%84%D8%AA%D9%88%D8%B5%D9%8A%D9%84',
  questions: 3,
  handedOver: true,
  message: { id: 'm1', name: 'سارة' },
  createdAt: '2026-12-30T09:00:00.000Z',
  lastAt: '2026-12-30T09:05:00.000Z',
  messages: [
    { id: '1', role: 'visitor', text: 'هل عندكم توصيل؟', createdAt: '2026-12-30T09:00:00.000Z' },
    {
      id: '2',
      role: 'assistant',
      text: 'نعم، **كل يوم**: [التوصيل](/delivery).',
      createdAt: '2026-12-30T09:00:01.000Z',
    },
  ],
};

describe('the visitors’ chat', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.visitorChat.settings).mockResolvedValue(settings);
    vi.mocked(api.visitorChat.saveSettings).mockResolvedValue({ ...settings, enabled: true });
    vi.mocked(api.visitorChat.get).mockResolvedValue(chat);
    vi.mocked(api.visitorChat.list).mockResolvedValue({
      data: [chat],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });
  });

  it('lists what was asked and narrows it to those who left a number', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<VisitorChatsPage />, { permissions: ['visitor-chat:view'] });
    expect((await screen.findAllByText('هل عندكم توصيل؟')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('رسالة من سارة').length).toBeGreaterThan(0);
    expect(screen.getAllByText('/التوصيل').length).toBeGreaterThan(0);
    await userEvent.click(screen.getByRole('button', { name: 'تركوا رقمهم' }));
    await waitFor(() =>
      expect(api.visitorChat.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ kind: 'requested' }),
      ),
    );
  });

  it('shows one as it was said, and the message it became', async () => {
    renderScreen(<VisitorChatPage />, { path: '/visitor-chat/:id', at: '/visitor-chat/c1' });
    expect(await screen.findByText('نعم، كل يوم: التوصيل (/delivery).')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'افتح رسالته' })).toHaveAttribute(
      'href',
      '/cms/messages/m1',
    );
  });

  it('turns the chat on, its questions one a line', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<ChatSettingsPage />);
    await userEvent.click(await screen.findByRole('switch', { name: 'شغّل المحادثة في الموقع' }));
    expect(screen.getByRole('link', { name: 'اختر النموذج' })).toHaveAttribute('href', '/ai/model');
    await userEvent.type(screen.getByLabelText('أسئلة مقترحة'), '{enter}كيف أطلب؟');
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    await waitFor(() => expect(api.visitorChat.saveSettings).toHaveBeenCalled());
    const sent = vi.mocked(api.visitorChat.saveSettings).mock.calls[0]![0];
    expect(sent).toMatchObject({
      enabled: true,
      questionsPerDay: 500,
      suggestions: { ar: ['ماذا تقدمون؟', 'كيف أطلب؟'], en: [] },
    });
    expect(sent).not.toHaveProperty('hasModel');
  });

  it('only shows the settings to those who may not change them', async () => {
    renderScreen(<ChatSettingsPage />, { permissions: ['visitor-chat-settings:view'] });
    expect(await screen.findByRole('switch', { name: 'شغّل المحادثة في الموقع' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'احفظ' })).not.toBeInTheDocument();
  });
});

describe('plain', () => {
  it('takes the marks off', () => {
    expect(plain('**أ** و[ب](/c)')).toBe('أ وب (/c)');
  });
});
