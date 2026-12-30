import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Member } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { MemberPage } from './MemberPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: { members: { get: vi.fn(), changeRole: vi.fn(), remove: vi.fn() }, lookup: vi.fn() },
}));

const nawaf: Member = {
  id: 'm2',
  userId: 'u2',
  name: 'نواف',
  email: 'nawaf@example.com',
  mobile: '+966551234567',
  isActive: true,
  role: { id: 'r-member', name: 'العضو', isOwner: false },
  ownPermissions: 0,
  teams: [{ id: 't1', name: 'المبيعات', isLead: false }],
  joinedAt: '2026-12-01T09:00:00Z',
};
const AT = { path: '/members/:id', at: '/members/m2' };

describe('MemberPage', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.members.get).mockReset().mockResolvedValue(nawaf);
    vi.mocked(api.members.changeRole).mockReset();
    vi.mocked(api.members.remove).mockReset().mockResolvedValue(undefined);
  });

  it('gives a person another of the organization’s own roles', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.lookup).mockResolvedValue({
      data: [
        { id: 'r-member', name: 'العضو' },
        { id: 'r-manager', name: 'المدير' },
      ],
      meta: { total: 2, page: 1, limit: 15, totalPages: 1 },
    });
    vi.mocked(api.members.changeRole).mockResolvedValue({
      ...nawaf,
      role: { id: 'r-manager', name: 'المدير', isOwner: false },
    });
    renderScreen(<MemberPage />, AT);
    expect(await screen.findByRole('heading', { level: 1, name: /نواف/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'المبيعات' })).toHaveAttribute('href', '/teams/t1');
    await userEvent.click(screen.getByRole('button', { name: 'الدور العضو' }));
    await userEvent.click(await screen.findByRole('option', { name: 'المدير' }));
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    await waitFor(() =>
      expect(api.members.changeRole).toHaveBeenCalledWith('m2', { roleId: 'r-manager' }),
    );
    expect(await screen.findByText('صار نواف المدير.')).toBeInTheDocument();
  });

  it('lets a person go, after asking', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<MemberPage />, AT);
    await userEvent.click(await screen.findByRole('button', { name: 'أخرِج نواف' }));
    await userEvent.click(await screen.findByRole('button', { name: 'نعم، أخرِجه' }));
    await waitFor(() => expect(api.members.remove).toHaveBeenCalledWith('m2'));
    expect(await screen.findByText('خرج نواف من المنشأة.')).toBeInTheDocument();
  });

  it('shows only what the person may do', async () => {
    renderScreen(<MemberPage />, { ...AT, permissions: ['members:view'] });
    await screen.findByRole('heading', { level: 1, name: /نواف/ });
    expect(screen.queryByRole('button', { name: /أخرِج/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'الدور العضو' })).toBeDisabled();
  });
});
