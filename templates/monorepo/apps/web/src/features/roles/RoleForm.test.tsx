import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { STAFF_ROLES } from './kinds';
// rawasi:feature organizations
import { ORGANIZATION_ROLES } from './kinds';
// rawasi:end organizations
import { RoleForm } from './RoleForm';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    platform: { roles: { permissions: vi.fn(), create: vi.fn(), update: vi.fn() } },
    // rawasi:feature organizations
    roles: { permissions: vi.fn(), create: vi.fn(), update: vi.fn() },
    // rawasi:end organizations
  },
}));

const catalog = [
  {
    resource: 'users',
    label: { ar: 'المستخدمون', en: 'Users' },
    keys: ['users:view', 'users:create', 'users:update', 'users:delete'],
    platform: true,
  },
  {
    resource: 'staff-roles',
    label: { ar: 'الأدوار والصلاحيات', en: 'Roles and permissions' },
    keys: ['staff-roles:view', 'staff-roles:create', 'staff-roles:update', 'staff-roles:delete'],
    platform: true,
  },
];

/** Names the role, takes every Users key and the roles' `view` alone, then saves. */
async function fillAndSave() {
  await userEvent.type(screen.getByLabelText('اسم الدور'), 'المبيعات');
  await userEvent.click(await screen.findByRole('checkbox', { name: 'المستخدمون' }));
  const roles = screen.getByRole('checkbox', { name: 'الأدوار والصلاحيات' });
  await userEvent.click(screen.getAllByRole('checkbox', { name: 'عرض' })[1]!);
  expect(roles).toHaveProperty('indeterminate', true);
  await userEvent.click(screen.getByRole('button', { name: 'أنشئ الدور' }));
}

describe('RoleForm', () => {
  it('builds a role from the API’s catalog: a whole resource, or one action', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.platform.roles.permissions).mockResolvedValue(catalog);
    vi.mocked(api.platform.roles.create).mockImplementation((body) =>
      Promise.resolve({
        id: 'r9',
        description: null,
        usersCount: 0,
        createdAt: '',
        updatedAt: '',
        ...body,
      }),
    );
    const onClose = vi.fn();
    renderScreen(<RoleForm kind={STAFF_ROLES} onClose={onClose} />);
    await fillAndSave();
    await waitFor(() =>
      expect(api.platform.roles.create).toHaveBeenCalledWith({
        name: 'المبيعات',
        description: undefined,
        permissions: [
          'staff-roles:view',
          'users:create',
          'users:delete',
          'users:update',
          'users:view',
        ],
      }),
    );
    expect(onClose).toHaveBeenCalled();
  });
  // rawasi:feature organizations

  it('gives an organization’s role whether new people get it', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.roles.permissions).mockResolvedValue(catalog);
    vi.mocked(api.roles.create).mockImplementation((body) =>
      Promise.resolve({
        id: 'r9',
        description: null,
        isOwner: false,
        membersCount: 0,
        createdAt: '',
        updatedAt: '',
        isDefault: false,
        ...body,
      }),
    );
    renderScreen(<RoleForm kind={ORGANIZATION_ROLES} onClose={vi.fn()} />);
    await fillAndSave();
    await waitFor(() =>
      expect(api.roles.create).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'المبيعات', isDefault: false }),
      ),
    );
  });
  // rawasi:end organizations
});
