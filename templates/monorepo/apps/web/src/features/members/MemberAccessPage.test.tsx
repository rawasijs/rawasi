import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MemberAccess } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { MemberAccessPage } from './MemberAccessPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    members: { access: vi.fn(), setAccess: vi.fn() },
    roles: { permissions: vi.fn(), get: vi.fn() },
    lookup: vi.fn(),
  },
}));

const access = (over: Partial<MemberAccess> = {}): MemberAccess => ({
  id: 'm2',
  name: 'نواف',
  email: 'nawaf@example.com',
  role: { id: 'r1', name: 'العضو', isOwner: false, permissions: ['teams:view'] },
  granted: [],
  denied: [],
  permissions: ['teams:view'],
  grantable: ['teams:view', 'teams:create'],
  locked: null,
  ...over,
});
const at = { path: '/members/:id/permissions', at: '/members/m2/permissions' };

describe('MemberAccessPage', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.roles.permissions).mockResolvedValue([
      {
        resource: 'teams',
        label: { ar: 'الفرق', en: 'Teams' },
        section: { key: 'team', label: { ar: 'الفريق', en: 'Team' } },
        keys: ['teams:view', 'teams:create'],
      },
    ]);
    vi.mocked(api.members.access).mockReset().mockResolvedValue(access());
    vi.mocked(api.members.setAccess)
      .mockReset()
      .mockResolvedValue(access({ granted: ['teams:create'] }));
  });

  it('gives one member a key besides their role’s in the organization', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<MemberAccessPage />, at);
    await userEvent.click(await screen.findByRole('checkbox', { name: 'إضافة' }));
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    await waitFor(() =>
      expect(api.members.setAccess).toHaveBeenCalledWith('m2', {
        roleId: 'r1',
        granted: ['teams:create'],
        denied: [],
      }),
    );
    expect(await screen.findByText('حُفظت صلاحيات نواف.')).toBeInTheDocument();
  });

  it('offers nothing to give or take where the member is an owner', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.members.access).mockResolvedValue(
      access({
        role: { id: 'r0', name: 'المالك', isOwner: true, permissions: ['teams:view'] },
        locked: 'owner',
      }),
    );
    renderScreen(<MemberAccessPage />, at);
    expect(await screen.findByText(/لا يغيّر صلاحياته إلا مالك مثله/)).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'احفظ' })).not.toBeInTheDocument();
  });
});
