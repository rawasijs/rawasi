import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CmsMessage } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { CmsMessagesPage } from './CmsMessagesPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: { cms: { messages: { list: vi.fn(), update: vi.fn(), remove: vi.fn() } } },
}));

const message = (over: Partial<CmsMessage> = {}): CmsMessage => ({
  id: 'msg1',
  name: 'سارة',
  email: null,
  mobile: '+966551234567',
  subject: 'استفسار عن الأسعار',
  body: 'أود معرفة الأسعار.',
  locale: 'ar',
  readAt: null,
  createdAt: '2026-12-15T09:00:00Z',
  ...over,
});

describe('the contact messages', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    for (const f of Object.values(api.cms.messages)) vi.mocked(f).mockReset();
    vi.mocked(api.cms.messages.list).mockResolvedValue({
      data: [message()],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });
  });

  it('reads a new message when it is opened, with a way to answer on WhatsApp', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.messages.update).mockResolvedValue(
      message({ readAt: '2026-12-16T09:00:00Z' }),
    );
    renderScreen(<CmsMessagesPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'افتح رسالة سارة' }));
    await waitFor(() =>
      expect(api.cms.messages.update).toHaveBeenCalledWith('msg1', { read: true }),
    );
    expect(screen.getByText('أود معرفة الأسعار.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'راسله على واتساب' })).toHaveAttribute(
      'href',
      'https://wa.me/966551234567',
    );
    expect(await screen.findByRole('button', { name: 'علّمها جديدة' })).toBeInTheDocument();
  });

  it('asks the API for new messages only', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<CmsMessagesPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'جديدة' }));
    await waitFor(() =>
      expect(api.cms.messages.list).toHaveBeenLastCalledWith({ page: 1, limit: 20, status: 'new' }),
    );
  });
});
