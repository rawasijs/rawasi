import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { UserAccess } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { UserAccessPage } from './UserAccessPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    platform: {
      users: { access: vi.fn(), setAccess: vi.fn() },
      roles: { permissions: vi.fn(), get: vi.fn() },
    },
    lookup: vi.fn(),
  },
}));

const crud = (r: string) => ['view', 'create', 'update', 'delete'].map((a) => `${r}:${a}`);
const group = (resource: string, ar: string) => ({
  resource,
  label: { ar, en: resource },
  section: { key: 'team', label: { ar: 'الفريق', en: 'Team' } },
  keys: crud(resource),
  platform: true,
});
const access = (over: Partial<UserAccess> = {}): UserAccess => ({
  id: 'u1',
  name: 'سارة',
  email: 'sara@example.com',
  isAdmin: false,
  staffRole: { id: 'r1', name: 'الدعم', permissions: ['users:delete', 'users:view'] },
  granted: [],
  denied: [],
  permissions: ['users:delete', 'users:view'],
  grantable: [...crud('users'), ...crud('staff-roles')],
  locked: null,
  ...over,
});
const at = { path: '/platform/users/:id/permissions', at: '/platform/users/u1/permissions' };
/** The boxes of one thing: its row in the picker. */
const row = async (name: string) =>
  within((await screen.findByRole('checkbox', { name })).closest('li')!);

describe('UserAccessPage', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.platform.roles.permissions).mockResolvedValue([
      group('users', 'الحسابات'),
      group('staff-roles', 'الأدوار'),
    ]);
    vi.mocked(api.platform.users.access).mockReset().mockResolvedValue(access());
    vi.mocked(api.platform.users.setAccess).mockReset().mockResolvedValue(access());
  });

  it('takes one key of the role’s and gives another, with the `view` it needs', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<UserAccessPage />, at);
    await userEvent.click((await row('الحسابات')).getByRole('checkbox', { name: 'حذف' }));
    await userEvent.click((await row('الأدوار')).getByRole('checkbox', { name: 'تعديل' }));
    expect(screen.getByText('سُحبت منه 1')).toBeInTheDocument();
    expect(screen.getByText('أُضيفت له 2')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    await waitFor(() =>
      expect(api.platform.users.setAccess).toHaveBeenCalledWith('u1', {
        isAdmin: false,
        staffRoleId: 'r1',
        granted: ['staff-roles:update', 'staff-roles:view'],
        denied: ['users:delete'],
      }),
    );
  });

  it('counts again from another role once it is picked', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.lookup).mockResolvedValue({
      data: [{ id: 'r2', name: 'المشرف' }],
      meta: { total: 1, page: 1, limit: 15, totalPages: 1 },
    });
    vi.mocked(api.platform.roles.get).mockResolvedValue({
      id: 'r2',
      name: 'المشرف',
      description: null,
      permissions: crud('users'),
      usersCount: 0,
      createdAt: '2026-12-01T09:00:00Z',
      updatedAt: '2026-12-01T09:00:00Z',
    });
    vi.mocked(api.platform.users.access).mockResolvedValue(access({ granted: ['users:update'] }));
    renderScreen(<UserAccessPage />, at);
    await userEvent.click(await screen.findByRole('button', { name: /الدعم/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'المشرف' }));
    // The new role gives it: it is no longer theirs alone.
    await waitFor(() => expect(screen.queryByText('أُضيفت له 1')).not.toBeInTheDocument());
    expect((await row('الحسابات')).getByRole('checkbox', { name: 'إضافة' })).toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    await waitFor(() =>
      expect(api.platform.users.setAccess).toHaveBeenCalledWith(
        'u1',
        expect.objectContaining({ staffRoleId: 'r2', granted: [], denied: [] }),
      ),
    );
  });

  it('goes back to the role’s own with one press', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.platform.users.access).mockResolvedValue(access({ denied: ['users:view'] }));
    renderScreen(<UserAccessPage />, at);
    await userEvent.click(await screen.findByRole('button', { name: 'ارجع إلى صلاحيات الدور' }));
    expect((await row('الحسابات')).getByRole('checkbox', { name: 'عرض' })).toBeChecked();
  });

  it('closes what the reader does not hold, and everything of their own', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.platform.users.access).mockResolvedValue(access({ grantable: crud('users') }));
    const { unmount } = renderScreen(<UserAccessPage />, at);
    expect((await row('الأدوار')).getByRole('checkbox', { name: 'عرض' })).toBeDisabled();
    expect((await row('الحسابات')).getByRole('checkbox', { name: 'عرض' })).toBeEnabled();
    unmount();

    vi.mocked(api.platform.users.access).mockResolvedValue(access({ locked: 'self' }));
    renderScreen(<UserAccessPage />, at);
    expect(await screen.findByText(/هذه صلاحياتك أنت/)).toBeInTheDocument();
    expect((await row('الحسابات')).getByRole('checkbox', { name: 'عرض' })).toBeDisabled();
  });
});
