import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Invitation, Member, Page } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { MembersPage } from './MembersPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    members: { list: vi.fn() },
    invitations: { list: vi.fn(), resend: vi.fn(), cancel: vi.fn() },
    lookup: vi.fn(),
  },
}));

const sara: Member = {
  id: 'm1',
  userId: 'u1',
  name: 'سارة أحمد',
  email: 'sara@example.com',
  mobile: null,
  isActive: true,
  role: { id: 'r-owner', name: 'المالك', isOwner: true },
  ownPermissions: 0,
  teams: [{ id: 't1', name: 'المبيعات', isLead: true }],
  joinedAt: '2026-12-01T09:00:00Z',
};
const invitation: Invitation = {
  id: 'i1',
  email: 'sami@example.com',
  locale: 'ar',
  role: null,
  invitedBy: { id: 'u1', name: 'سارة أحمد' },
  sentAt: '2026-12-14T09:00:00Z',
  expiresAt: '2026-12-21T09:00:00Z',
  expired: false,
  createdAt: '2026-12-14T09:00:00Z',
};
const page = <T,>(data: T[]): Page<T> => ({
  data,
  meta: { total: data.length, page: 1, limit: 20, totalPages: 1 },
});

describe('MembersPage', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.members.list)
      .mockReset()
      .mockResolvedValue(page([sara]));
    vi.mocked(api.invitations.list).mockReset().mockResolvedValue(page<Invitation>([]));
  });

  it('lists the organization’s people with their role and teams, each opened on a page', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<MembersPage />);
    const row = (await screen.findByRole('rowheader', { name: /سارة أحمد/ })).closest('tr')!;
    expect(within(row).getByText('المالك')).toBeInTheDocument();
    expect(within(row).getByText('المبيعات')).toBeInTheDocument();
    expect(within(row).getByRole('link', { name: 'سارة أحمد' })).toHaveAttribute(
      'href',
      '/members/m1',
    );
    expect(screen.getByRole('link', { name: 'ادعُ شخصًا' })).toHaveAttribute(
      'href',
      '/members/invite',
    );
    expect(api.members.list).toHaveBeenCalledWith({ page: 1, limit: 20 });
  });

  it('asks for the people of one role', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.lookup).mockResolvedValue(page([{ id: 'r-member', name: 'العضو' }]));
    renderScreen(<MembersPage />);
    await userEvent.click(await screen.findByRole('button', { name: /كل الأدوار/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'العضو' }));
    await waitFor(() =>
      expect(api.members.list).toHaveBeenLastCalledWith({ page: 1, limit: 20, roleId: 'r-member' }),
    );
  });

  it('lists the invitations waiting, to send again or cancel', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.invitations.list).mockResolvedValue(page([invitation]));
    vi.mocked(api.invitations.resend).mockResolvedValue(invitation);
    vi.mocked(api.invitations.cancel).mockResolvedValue(undefined);
    renderScreen(<MembersPage />);
    const card = await screen.findByRole('region', { name: 'الدعوات' });
    expect(within(card).getByText('بانتظار القبول')).toBeInTheDocument();
    expect(within(card).getByText(/الدور الافتراضي/)).toBeInTheDocument();
    await userEvent.click(
      within(card).getByRole('button', { name: 'أعد إرسال دعوة sami@example.com' }),
    );
    expect(api.invitations.resend).toHaveBeenCalledWith('i1');
    await userEvent.click(within(card).getByRole('button', { name: 'ألغِ دعوة sami@example.com' }));
    await userEvent.click(await screen.findByRole('button', { name: 'نعم، ألغِها' }));
    await waitFor(() => expect(api.invitations.cancel).toHaveBeenCalledWith('i1'));
  });

  it('shows only what the person may do', async () => {
    renderScreen(<MembersPage />, { permissions: ['members:view'] });
    await screen.findByRole('rowheader', { name: /سارة أحمد/ });
    expect(screen.queryByRole('link', { name: 'ادعُ شخصًا' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /كل الأدوار/ })).not.toBeInTheDocument();
  });
});
