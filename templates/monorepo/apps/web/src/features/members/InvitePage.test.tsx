import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Invitation } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { InvitePage } from './InvitePage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: { invitations: { invite: vi.fn() }, lookup: vi.fn() },
}));

const sent = (email: string): Invitation => ({
  id: 'i1',
  email,
  locale: 'ar',
  role: null,
  invitedBy: null,
  sentAt: '2026-12-14T09:00:00Z',
  expiresAt: '2026-12-21T09:00:00Z',
  expired: false,
  createdAt: '2026-12-14T09:00:00Z',
});

describe('InvitePage', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.invitations.invite)
      .mockReset()
      .mockImplementation((body) => Promise.resolve(sent(body.email)));
  });

  it('invites someone by email, with the default role unless another is chosen', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<InvitePage />, { path: '/members/invite' });
    await userEvent.click(screen.getByRole('button', { name: 'أرسل الدعوة' }));
    expect(await screen.findByText('هذا الحقل مطلوب.')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('البريد الإلكتروني'), ' reem@example.com ');
    await userEvent.click(screen.getByRole('button', { name: 'أرسل الدعوة' }));
    await waitFor(() =>
      expect(api.invitations.invite).toHaveBeenCalledWith({
        email: 'reem@example.com',
        roleId: undefined,
        locale: 'ar',
      }),
    );
    expect(await screen.findByText('أُرسلت الدعوة إلى reem@example.com.')).toBeInTheDocument();
  });

  it('starts another at once, for several people', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<InvitePage />, { path: '/members/invite' });
    const email = screen.getByLabelText('البريد الإلكتروني');
    await userEvent.type(email, 'reem@example.com');
    await userEvent.click(screen.getByRole('button', { name: 'أرسلها وادعُ آخر' }));
    await waitFor(() => expect(email).toHaveValue(''));
    expect(api.invitations.invite).toHaveBeenCalledTimes(1);
  });
});
