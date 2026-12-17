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
    members: { list: vi.fn(), changeRole: vi.fn(), remove: vi.fn() },
    invitations: { list: vi.fn(), invite: vi.fn(), resend: vi.fn(), cancel: vi.fn() },
    roles: { lookup: vi.fn() },
  },
}));

const member = (over: Partial<Member> = {}): Member => ({
  id: 'm1',
  userId: 'u1',
  name: 'سارة أحمد',
  email: 'sara@example.com',
  mobile: null,
  isActive: true,
  role: { id: 'r-owner', name: 'المالك', isOwner: true },
  teams: [{ id: 't1', name: 'المبيعات', isLead: true }],
  joinedAt: '2026-12-01T09:00:00Z',
  ...over,
});
const invitation = (over: Partial<Invitation> = {}): Invitation => ({
  id: 'i1',
  email: 'sami@example.com',
  locale: 'ar',
  role: null,
  invitedBy: { id: 'u1', name: 'سارة أحمد' },
  sentAt: '2026-12-14T09:00:00Z',
  expiresAt: '2026-12-21T09:00:00Z',
  expired: false,
  createdAt: '2026-12-14T09:00:00Z',
  ...over,
});
const page = <T,>(data: T[]): Page<T> => ({
  data,
  meta: { total: data.length, page: 1, limit: 20, totalPages: 1 },
});
const nawaf = member({
  id: 'm2',
  userId: 'u2',
  name: 'نواف',
  email: 'nawaf@example.com',
  role: { id: 'r-member', name: 'العضو', isOwner: false },
  teams: [],
});

describe('MembersPage', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.members.list).mockReset();
    vi.mocked(api.members.list).mockResolvedValue(page([member(), nawaf]));
    vi.mocked(api.invitations.list).mockReset();
    vi.mocked(api.invitations.list).mockResolvedValue(page<Invitation>([]));
  });

  it('lists the organization’s people with their role and teams, 20 a page', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<MembersPage />);
    const row = (await screen.findByRole('rowheader', { name: /سارة أحمد/ })).closest('tr')!;
    expect(within(row).getByText('المالك')).toBeInTheDocument();
    expect(within(row).getByText('المبيعات')).toBeInTheDocument();
    expect(api.members.list).toHaveBeenCalledWith({ page: 1, limit: 20 });
  });

  it('invites someone by email into the organization', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.invitations.invite).mockResolvedValue(invitation({ email: 'reem@example.com' }));
    renderScreen(<MembersPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'ادعُ شخصًا' }));
    const form = screen.getByRole('complementary', { name: 'دعوة شخص' });
    await userEvent.type(within(form).getByLabelText('البريد الإلكتروني'), ' reem@example.com ');
    await userEvent.click(within(form).getByRole('button', { name: 'أرسل الدعوة' }));
    await waitFor(() =>
      expect(api.invitations.invite).toHaveBeenCalledWith({
        email: 'reem@example.com',
        roleId: undefined,
        locale: 'ar',
      }),
    );
    expect(await screen.findByText('أُرسلت الدعوة إلى reem@example.com.')).toBeInTheDocument();
  });

  it('lists the invitations waiting, to send again or cancel', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.invitations.list).mockResolvedValue(page([invitation()]));
    vi.mocked(api.invitations.resend).mockResolvedValue(invitation());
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

  it('gives a member another role from the organization’s own', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.roles.lookup).mockResolvedValue(
      page([
        { id: 'r-member', name: 'العضو', isOwner: false },
        { id: 'r-manager', name: 'المدير', isOwner: false },
      ]),
    );
    vi.mocked(api.members.changeRole).mockResolvedValue({
      ...nawaf,
      role: { id: 'r-manager', name: 'المدير', isOwner: false },
    });
    renderScreen(<MembersPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'غيّر دور نواف' }));
    const form = screen.getByRole('complementary', { name: 'دور نواف' });
    await userEvent.click(within(form).getByRole('button', { name: 'الدور العضو' }));
    await userEvent.click(await within(form).findByRole('option', { name: 'المدير' }));
    await userEvent.click(within(form).getByRole('button', { name: 'احفظ الدور' }));
    await waitFor(() =>
      expect(api.members.changeRole).toHaveBeenCalledWith('m2', { roleId: 'r-manager' }),
    );
    expect(await screen.findByText('صار نواف المدير.')).toBeInTheDocument();
  });

  it('lets a member go, after asking', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.members.remove).mockResolvedValue(undefined);
    renderScreen(<MembersPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'أخرِج نواف' }));
    await userEvent.click(await screen.findByRole('button', { name: 'نعم، أخرِجه' }));
    await waitFor(() => expect(api.members.remove).toHaveBeenCalledWith('m2'));
    expect(await screen.findByText('خرج نواف من المنشأة.')).toBeInTheDocument();
  });

  it('shows only what the person may do', async () => {
    renderScreen(<MembersPage />, { permissions: ['members:view'] });
    await screen.findByRole('rowheader', { name: /سارة أحمد/ });
    expect(screen.queryByRole('button', { name: 'ادعُ شخصًا' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /غيّر دور/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /أخرِج/ })).not.toBeInTheDocument();
  });
});
