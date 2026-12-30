import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { STAFF_ROLES } from './kinds';
import { RoleView } from './RolePage';
// rawasi:feature organizations
import { RolePage } from './RolePage';
// rawasi:end organizations

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    platform: { roles: { get: vi.fn(), permissions: vi.fn(), create: vi.fn(), update: vi.fn() } },
    // rawasi:feature organizations
    roles: { get: vi.fn(), permissions: vi.fn(), create: vi.fn(), update: vi.fn() },
    // rawasi:end organizations
  },
}));

const catalog = [
  {
    resource: 'users',
    label: { ar: 'المستخدمون', en: 'Users' },
    section: { key: 'team', label: { ar: 'الفريق', en: 'Team' } },
    keys: ['users:view', 'users:create', 'users:update', 'users:delete'],
    platform: true,
  },
  {
    resource: 'staff-roles',
    label: { ar: 'الأدوار والصلاحيات', en: 'Roles and permissions' },
    section: { key: 'team', label: { ar: 'الفريق', en: 'Team' } },
    keys: ['staff-roles:view', 'staff-roles:create', 'staff-roles:update', 'staff-roles:delete'],
    platform: true,
  },
];
const support = {
  id: 'r9',
  name: 'الدعم',
  description: null,
  permissions: ['users:view', 'staff-roles:view'],
  usersCount: 2,
  createdAt: '2026-12-01T09:00:00Z',
  updatedAt: '2026-12-01T09:00:00Z',
};
const PATHS = ['/platform/roles/new', '/platform/roles/:id'];
const box = (name: string) => screen.findByRole('checkbox', { name });

describe('a role’s page', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.platform.roles.permissions).mockResolvedValue(catalog);
    vi.mocked(api.platform.roles.get).mockResolvedValue(support);
  });

  it('builds a role from the API’s catalog: a whole resource, or one action', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.platform.roles.create).mockImplementation((body) =>
      Promise.resolve({ ...support, ...body }),
    );
    renderScreen(<RoleView kind={STAFF_ROLES} title="الأدوار" />, { path: PATHS });
    await userEvent.type(screen.getByLabelText('اسم الدور'), 'المبيعات');
    await userEvent.click(await box('المستخدمون'));
    await userEvent.click(screen.getAllByRole('checkbox', { name: 'عرض' })[1]!);
    expect(await box('الأدوار والصلاحيات')).toHaveProperty('indeterminate', true);
    await userEvent.click(screen.getByRole('button', { name: 'أنشئ الدور' }));
    await waitFor(() =>
      expect(api.platform.roles.create).toHaveBeenCalledWith({
        name: 'المبيعات',
        description: '',
        permissions: [
          'staff-roles:view',
          'users:create',
          'users:delete',
          'users:update',
          'users:view',
        ],
      }),
    );
  });

  it('offers to save only what changed: a box ticked and unticked is nothing', async () => {
    renderScreen(<RoleView kind={STAFF_ROLES} title="الأدوار" />, {
      path: PATHS,
      at: '/platform/roles/r9',
    });
    const group = await box('المستخدمون');
    expect(group).toHaveProperty('indeterminate', true);
    expect(screen.queryByRole('button', { name: 'احفظ' })).not.toBeInTheDocument();
    const add = screen.getAllByRole('checkbox', { name: 'إضافة' })[0]!;
    await userEvent.click(add);
    expect(screen.getByRole('button', { name: 'احفظ' })).toBeInTheDocument();
    await userEvent.click(add);
    expect(screen.queryByRole('button', { name: 'احفظ' })).not.toBeInTheDocument();
  });
  // rawasi:feature organizations

  it('gives an organization’s role whether new people get it, and never touches the owner’s', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.roles.permissions).mockResolvedValue(catalog);
    vi.mocked(api.roles.create).mockImplementation((body) =>
      Promise.resolve({ ...support, isOwner: false, membersCount: 0, isDefault: true, ...body }),
    );
    vi.mocked(api.roles.get).mockResolvedValue({
      ...support,
      id: 'owner',
      name: 'المالك',
      isOwner: true,
      isDefault: false,
      membersCount: 1,
    });
    const { unmount } = renderScreen(<RolePage />, { path: ['/roles/new', '/roles/:id'] });
    await userEvent.type(screen.getByLabelText('اسم الدور'), 'المبيعات');
    await userEvent.click(screen.getByRole('switch', { name: /دور الأشخاص الجدد/ }));
    await userEvent.click(screen.getByRole('button', { name: 'أنشئ الدور' }));
    await waitFor(() =>
      expect(api.roles.create).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'المبيعات', isDefault: true }),
      ),
    );
    unmount();
    renderScreen(<RolePage />, { path: '/roles/:id', at: '/roles/owner' });
    expect(await screen.findByText(/يملك المالك كل صلاحيات المنشأة/)).toBeInTheDocument();
    expect(screen.getByLabelText('اسم الدور')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'حذف' })).not.toBeInTheDocument();
  });
  // rawasi:end organizations
});
