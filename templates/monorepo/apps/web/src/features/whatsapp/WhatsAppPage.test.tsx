import { HttpError } from '@rawasi/http';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  Page,
  WhatsAppConversation,
  WhatsAppMessage,
  WhatsAppNumber,
} from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { WhatsAppPage } from './WhatsAppPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    whatsapp: {
      number: vi.fn(),
      conversations: vi.fn(),
      conversation: vi.fn(),
      messages: vi.fn(),
      send: vi.fn(),
    },
  },
}));

const page = <T,>(data: T[]): Page<T> => ({
  data,
  meta: { total: data.length, page: 1, limit: 50, totalPages: 1 },
});
const connected: WhatsAppNumber = {
  connected: true,
  phoneNumberId: '1065',
  displayPhone: '+966 11 234 5678',
  verifiedName: 'Test Org',
  connectedAt: '2026-12-18T09:00:00Z',
  webhookReady: true,
  webhookPath: '/api/v1/whatsapp/webhook',
};
const sara: WhatsAppConversation = {
  contact: '966551234567',
  contactName: 'سارة',
  lastMessageAt: '2026-12-18T09:00:00Z',
  lastText: 'هل الطلب جاهز؟',
  lastDirection: 'in',
  unanswered: 1,
  canReply: true,
};
const message = (over: Partial<WhatsAppMessage>): WhatsAppMessage => ({
  id: 'm1',
  direction: 'in',
  type: 'text',
  text: 'هل الطلب جاهز؟',
  status: null,
  at: '2026-12-18T09:00:00Z',
  sentBy: null,
  ...over,
});

describe('WhatsAppPage', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.whatsapp.number).mockResolvedValue(connected);
    vi.mocked(api.whatsapp.conversations).mockResolvedValue(page([sara]));
    vi.mocked(api.whatsapp.conversation).mockResolvedValue(sara);
    vi.mocked(api.whatsapp.messages).mockResolvedValue(
      page([
        message({
          id: 'm2',
          direction: 'out',
          text: 'نعم',
          status: 'read',
          at: '2026-12-18T09:01:00Z',
          sentBy: { id: 'u1', name: 'ريم' },
        }),
        message({}),
      ]),
    );
    vi.mocked(api.whatsapp.send).mockResolvedValue({ messageId: 'wamid.1' });
  });

  it('lists the conversations, with what is still unanswered', async () => {
    renderScreen(<WhatsAppPage />);
    expect(await screen.findByRole('button', { name: /سارة/ })).toBeInTheDocument();
    expect(screen.getByText('1 بلا رد')).toBeInTheDocument();
    expect(screen.getByText(/اختر محادثة/)).toBeInTheDocument();
  });

  it('shows a conversation oldest first, and replies with free text within the 24 hours', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<WhatsAppPage />, { path: '/whatsapp', at: '/whatsapp?c=966551234567' });
    const thread = await screen.findByRole('list', { name: 'سارة' });
    const lines = within(thread).getAllByRole('listitem');
    expect(lines[0]).toHaveTextContent('هل الطلب جاهز؟');
    expect(lines[1]).toHaveTextContent('نعم');
    expect(lines[1]).toHaveTextContent('قُرئت');
    expect(lines[1]).toHaveTextContent('أرسلها ريم');
    await userEvent.type(screen.getByRole('textbox', { name: 'ردّك' }), 'جاهز الآن');
    await userEvent.click(screen.getByRole('button', { name: 'أرسل' }));
    await waitFor(() =>
      expect(api.whatsapp.send).toHaveBeenCalledWith('966551234567', { text: 'جاهز الآن' }),
    );
  });

  it('starts a new conversation with an approved template', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.whatsapp.conversation).mockRejectedValue(
      new HttpError({ status: 404, code: 'NOT_FOUND', message: 'No conversation' }),
    );
    vi.mocked(api.whatsapp.messages).mockResolvedValue(page([]));
    renderScreen(<WhatsAppPage />, { path: '/whatsapp', at: '/whatsapp?c=966500000000' });
    expect(await screen.findByText(/مرت 24 ساعة/)).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'ردّك' })).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/اسم القالب/), 'order_ready');
    await userEvent.type(screen.getByLabelText(/قيم القالب/), 'A-12{enter}الرياض');
    await userEvent.click(screen.getByRole('button', { name: 'أرسل القالب' }));
    await waitFor(() =>
      expect(api.whatsapp.send).toHaveBeenCalledWith('966500000000', {
        template: 'order_ready',
        language: 'ar',
        params: ['A-12', 'الرياض'],
      }),
    );
  });

  it('says when the organization has no number yet', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.whatsapp.number).mockResolvedValue({ ...connected, connected: false });
    renderScreen(<WhatsAppPage />);
    expect(await screen.findByText(/لم يُربط رقم واتساب/)).toBeInTheDocument();
  });

  it('shows no reply box to someone who may only read', async () => {
    renderScreen(<WhatsAppPage />, {
      path: '/whatsapp',
      at: '/whatsapp?c=966551234567',
      permissions: ['whatsapp:view'],
    });
    expect(await screen.findByText('نعم')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'ردّك' })).not.toBeInTheDocument();
    expect(screen.queryByText('رقم واتساب')).not.toBeInTheDocument();
  });
});
