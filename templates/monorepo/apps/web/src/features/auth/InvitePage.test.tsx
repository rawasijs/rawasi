import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { InvitePage } from './InvitePage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    auth: { login: vi.fn() },
    invitations: { preview: vi.fn(), accept: vi.fn() },
  },
}));

describe('InvitePage', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.invitations.preview).mockReset();
  });

  it('says whose invitation it is, then joins and signs in', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.invitations.preview).mockResolvedValue({
      email: 'reem@example.com',
      organization: { id: 'o1', name: 'Acme' },
      expiresAt: '2026-12-21T09:00:00Z',
      hasAccount: false,
    });
    vi.mocked(api.invitations.accept).mockResolvedValue({
      email: 'reem@example.com',
      organization: { id: 'o1', name: 'Acme' },
      newAccount: true,
    });
    vi.mocked(api.auth.login).mockRejectedValue(new Error('not in this test'));
    renderScreen(<InvitePage />, { path: '/invite', at: '/invite#inv_token' });
    expect(await screen.findByText(/إلى Acme بالبريد reem@example.com/)).toBeInTheDocument();
    expect(api.invitations.preview).toHaveBeenCalledWith('inv_token');

    await userEvent.type(screen.getByLabelText('اسمك'), 'ريم');
    await userEvent.type(screen.getByLabelText('كلمة المرور'), 'reem-long-passphrase');
    await userEvent.click(screen.getByRole('button', { name: 'انضم' }));
    expect(api.invitations.accept).toHaveBeenCalledWith({
      token: 'inv_token',
      name: 'ريم',
      password: 'reem-long-passphrase',
    });
    expect(api.auth.login).toHaveBeenCalledWith({
      email: 'reem@example.com',
      password: 'reem-long-passphrase',
      device: undefined,
    });
  });

  it('lets someone with an account join with the link alone', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.invitations.preview).mockResolvedValue({
      email: 'reem@example.com',
      organization: { id: 'o2', name: 'Acme' },
      expiresAt: '2026-12-21T09:00:00Z',
      hasAccount: true,
    });
    vi.mocked(api.invitations.accept).mockResolvedValue({
      email: 'reem@example.com',
      organization: { id: 'o2', name: 'Acme' },
      newAccount: false,
    });
    renderScreen(<InvitePage />, { path: '/invite', at: '/invite#inv_token' });
    expect(await screen.findByText('انضم إلى Acme')).toBeInTheDocument();
    expect(screen.queryByLabelText('كلمة المرور')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'انضم' }));
    expect(api.invitations.accept).toHaveBeenCalledWith({ token: 'inv_token' });
  });

  it('says so when the link does not work', async () => {
    const { api } = await import('@/api/client');
    const { HttpError } = await import('@rawasi/http');
    vi.mocked(api.invitations.preview).mockRejectedValue(
      new HttpError({ status: 404, code: 'INVITATION_INVALID', message: 'x' }),
    );
    renderScreen(<InvitePage />, { path: '/invite', at: '/invite#inv_dead' });
    expect(await screen.findByText('هذه الدعوة لا تعمل')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'إلى تسجيل الدخول' })).toHaveAttribute(
      'href',
      '/login',
    );
  });
});
