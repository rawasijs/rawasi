import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AssistantConversation, AssistantStatus, Page } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { AssistantPage } from './AssistantPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    assistant: {
      status: vi.fn(),
      conversations: vi.fn(),
      conversation: vi.fn(),
      ask: vi.fn(),
      confirm: vi.fn(),
      dismiss: vi.fn(),
    },
  },
}));

const on: AssistantStatus = { enabled: true, model: 'claude-opus-5-5', used: 0, limit: 1000 };
const empty: Page<never> = { data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } };
const waiting: AssistantConversation = {
  id: 'c1',
  title: 'أضف دور الدعم',
  updatedAt: '2026-12-18T09:00:00Z',
  messages: [
    { id: 'm1', role: 'user', text: 'أضف دور الدعم', createdAt: '2026-12-18T09:00:00Z' },
    { id: 'm2', role: 'assistant', text: 'سأضيفه بعد موافقتك.', createdAt: '2026-12-18T09:00:01Z' },
  ],
  proposal: {
    id: 'p1',
    tool: 'StaffRoles_create',
    title: 'Create a staff role',
    method: 'POST',
    path: '/api/v1/platform/roles',
    input: { body: { name: 'الدعم' } },
  },
};

describe('AssistantPage', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.assistant.status).mockResolvedValue(on);
    vi.mocked(api.assistant.conversations).mockResolvedValue(empty);
  });

  it('says so when the assistant is off', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.assistant.status).mockResolvedValue({ ...on, enabled: false });
    renderScreen(<AssistantPage />);
    expect(await screen.findByText(/المساعد غير مفعّل/)).toBeInTheDocument();
  });

  it('asks in a new conversation', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.assistant.ask).mockResolvedValue({
      conversationId: 'c9',
      text: 'لديك دوران.',
      proposal: null,
      refused: false,
    });
    renderScreen(<AssistantPage />);
    await userEvent.type(await screen.findByRole('textbox', { name: 'سؤالك' }), 'ما الأدوار؟');
    await userEvent.click(screen.getByRole('button', { name: 'أرسل' }));
    await waitFor(() => expect(api.assistant.ask).toHaveBeenCalledWith('ما الأدوار؟', undefined));
  });

  it('shows a proposed change with its exact inputs, and runs it only on Yes', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.assistant.conversation).mockResolvedValue(waiting);
    vi.mocked(api.assistant.confirm).mockResolvedValue({ ok: true, status: 201 });
    renderScreen(<AssistantPage />, { at: '/?c=c1' });
    expect(await screen.findByText(/Create a staff role/)).toBeInTheDocument();
    expect(screen.getByText(/"name": "الدعم"/)).toBeInTheDocument();
    expect(api.assistant.confirm).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'نعم، نفّذ' }));
    await waitFor(() => expect(api.assistant.confirm).toHaveBeenCalledWith('c1', 'p1'));
    expect(await screen.findByText('تم التنفيذ.')).toBeInTheDocument();
  });

  it('sets a proposed change aside on No', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.assistant.conversation).mockResolvedValue(waiting);
    vi.mocked(api.assistant.dismiss).mockResolvedValue(undefined);
    renderScreen(<AssistantPage />, { at: '/?c=c1' });
    await userEvent.click(await screen.findByRole('button', { name: 'لا' }));
    await waitFor(() => expect(api.assistant.dismiss).toHaveBeenCalledWith('c1'));
    expect(api.assistant.confirm).not.toHaveBeenCalled();
  });
});
