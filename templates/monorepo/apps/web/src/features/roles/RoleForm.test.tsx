import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { ORGANIZATION_ROLES } from './kinds';
import { RoleForm } from './RoleForm';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: { roles: { permissions: vi.fn(), create: vi.fn(), update: vi.fn() } },
}));

const catalog = [
  {
    resource: 'users',
    label: { ar: 'المستخدمون', en: 'Users' },
    keys: ['users:view', 'users:create', 'users:update', 'users:delete'],
  },
  {
    resource: 'roles',
    label: { ar: 'الأدوار والصلاحيات', en: 'Roles and permissions' },
    keys: ['roles:view', 'roles:create', 'roles:update', 'roles:delete'],
  },
];

describe('RoleForm', () => {
  it('builds a role from the API’s catalog: a whole resource, or one action', async () => {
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
    const onClose = vi.fn();
    renderScreen(<RoleForm kind={ORGANIZATION_ROLES} onClose={onClose} />);
    await userEvent.type(screen.getByLabelText('اسم الدور'), 'المبيعات');
    await userEvent.click(await screen.findByRole('checkbox', { name: 'المستخدمون' }));
    const roles = screen.getByRole('checkbox', { name: 'الأدوار والصلاحيات' });
    await userEvent.click(screen.getAllByRole('checkbox', { name: 'عرض' })[1]!);
    expect(roles).toHaveProperty('indeterminate', true);
    await userEvent.click(screen.getByRole('button', { name: 'أنشئ الدور' }));
    await waitFor(() =>
      expect(api.roles.create).toHaveBeenCalledWith({
        name: 'المبيعات',
        description: undefined,
        isDefault: false,
        permissions: ['roles:view', 'users:create', 'users:delete', 'users:update', 'users:view'],
      }),
    );
    expect(onClose).toHaveBeenCalled();
  });
});
