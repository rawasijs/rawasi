import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { UserPage } from './UserPage';
import { UsersPage } from './UsersPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    platform: {
      users: { list: vi.fn(), get: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() },
    },
    lookup: vi.fn(),
    auth: { me: vi.fn() },
  },
}));

const person = (over: Partial<User> = {}): User => ({
  id: 'u1',
  email: 'sara@example.com',
  name: 'سارة أحمد',
  isActive: true,
  isAdmin: false,
  locale: 'ar',
  mobile: null,
  twoFactor: false,
  staffRole: { id: 'r1', name: 'المبيعات' },
  ownPermissions: 0,
  // rawasi:feature organizations
  organizations: [
    { id: 'o1', name: 'Sara Co', role: 'المالك', isOwner: true },
    { id: 'o2', name: 'Other Co', role: 'العضو', isOwner: false },
  ],
  // rawasi:end organizations
  lastLoginAt: null,
  createdAt: '2026-12-01T09:00:00Z',
  updatedAt: '2026-12-01T09:00:00Z',
  ...over,
});
const PATHS = ['/platform/users/new', '/platform/users/:id'];
const AT = '/platform/users/u1';

beforeEach(async () => {
  const { api } = await import('@/api/client');
  for (const f of Object.values(api.platform.users)) vi.mocked(f).mockReset();
  vi.mocked(api.platform.users.list).mockResolvedValue({
    data: [
      person(),
      person({ id: 'u2', name: 'نواف', email: 'nawaf@example.com', isActive: false }),
    ],
    meta: { total: 2, page: 1, limit: 20, totalPages: 1 },
  });
  vi.mocked(api.platform.users.get).mockResolvedValue(person());
});

describe('UsersPage', () => {
  it('lists every account with its staff role and status, 20 a page', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<UsersPage />);
    const row = (await screen.findByRole('rowheader', { name: /سارة أحمد/ })).closest('tr')!;
    expect(within(row).getByText('المبيعات')).toBeInTheDocument();
    // rawasi:feature organizations
    expect(within(row).getByText('Sara Co، Other Co')).toBeInTheDocument();
    // rawasi:end organizations
    expect(within(row).getByText('يدخل')).toBeInTheDocument();
    expect(screen.getByText('موقوف', { selector: 'td span' })).toBeInTheDocument();
    expect(within(row).getByRole('link', { name: 'سارة أحمد' })).toHaveAttribute('href', AT);
    expect(api.platform.users.list).toHaveBeenCalledWith({ page: 1, limit: 20 });
  });

  it('asks the API for the view picked', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<UsersPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'موقوف' }));
    await waitFor(() =>
      expect(api.platform.users.list).toHaveBeenLastCalledWith({
        page: 1,
        limit: 20,
        isActive: 'false',
      }),
    );
  });

  it('shows only what the person may do', async () => {
    renderScreen(<UsersPage />, { permissions: ['users:view'] });
    await screen.findByRole('rowheader', { name: /سارة أحمد/ });
    expect(screen.queryByRole('link', { name: 'أضف حسابًا' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /حذف/ })).not.toBeInTheDocument();
  });
});

describe('an account’s page', () => {
  it('adds a person with a first password long enough', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.platform.users.create).mockResolvedValue(person({ id: 'u3', name: 'ريم' }));
    renderScreen(<UserPage />, { path: PATHS });
    await userEvent.type(screen.getByLabelText('الاسم'), 'ريم');
    await userEvent.type(screen.getByLabelText('البريد الإلكتروني'), 'reem@example.com');
    await userEvent.type(screen.getByLabelText('كلمة المرور'), 'short');
    await userEvent.click(screen.getByRole('button', { name: 'أضف الحساب' }));
    expect(await screen.findByText('كلمة المرور 8 أحرف على الأقل.')).toBeInTheDocument();
    expect(api.platform.users.create).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText('كلمة المرور'), '-and-longer');
    await userEvent.click(screen.getByRole('button', { name: 'أضف الحساب' }));
    await waitFor(() =>
      expect(api.platform.users.create).toHaveBeenCalledWith({
        name: 'ريم',
        email: 'reem@example.com',
        password: 'short-and-longer',
        staffRoleId: undefined,
        locale: 'ar',
      }),
    );
  });

  it('stops a person from signing in, their password left as it is', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.platform.users.update).mockResolvedValue(person({ isActive: false }));
    renderScreen(<UserPage />, { path: PATHS, at: AT });
    await userEvent.click(await screen.findByRole('switch', { name: /يستطيع الدخول/ }));
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    await waitFor(() =>
      expect(api.platform.users.update).toHaveBeenCalledWith('u1', {
        name: 'سارة أحمد',
        mobile: null,
        staffRoleId: 'r1',
        isActive: false,
      }),
    );
    expect(screen.getByLabelText('البريد الإلكتروني')).toBeDisabled();
  });
});
