import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Page, User } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { UsersPage } from './UsersPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    platform: {
      users: { list: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() },
      roles: { lookup: vi.fn() },
    },
    auth: { me: vi.fn() },
  },
}));

const person = (over: Partial<User>): User => ({
  id: 'u1',
  email: 'sara@example.com',
  name: 'سارة أحمد',
  isActive: true,
  isAdmin: false,
  locale: 'ar',
  mobile: null,
  twoFactor: false,
  staffRole: { id: 'r1', name: 'المبيعات' },
  // rawasi:feature organizations
  organizations: [],
  // rawasi:end organizations
  lastLoginAt: null,
  createdAt: '2026-12-01T09:00:00Z',
  updatedAt: '2026-12-01T09:00:00Z',
  ...over,
});
const page = <T,>(data: T[]): Page<T> => ({
  data,
  meta: { total: data.length, page: 1, limit: 20, totalPages: 1 },
});

describe('UsersPage', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.platform.users.list).mockReset();
    vi.mocked(api.platform.users.list).mockResolvedValue(
      page([
        person({}),
        person({ id: 'u2', name: 'نواف', email: 'nawaf@example.com', isActive: false }),
      ]),
    );
  });

  it('lists every account with its staff role and status, 20 a page', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.platform.users.list).mockResolvedValue(
      page([
        person({
          // rawasi:feature organizations
          organizations: [
            { id: 'o1', name: 'Sara Co', role: 'المالك', isOwner: true },
            { id: 'o2', name: 'Other Co', role: 'العضو', isOwner: false },
          ],
          // rawasi:end organizations
        }),
        person({ id: 'u2', name: 'نواف', email: 'nawaf@example.com', isActive: false }),
      ]),
    );
    renderScreen(<UsersPage />);
    const row = (await screen.findByRole('rowheader', { name: /سارة أحمد/ })).closest('tr')!;
    expect(within(row).getByText('المبيعات')).toBeInTheDocument();
    // rawasi:feature organizations
    expect(within(row).getByText('Sara Co، Other Co')).toBeInTheDocument();
    // rawasi:end organizations
    expect(within(row).getByText('يدخل')).toBeInTheDocument();
    expect(screen.getByText('موقوف', { selector: 'td span' })).toBeInTheDocument();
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
        isActive: false,
      }),
    );
  });

  it('adds a person with a first password long enough', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.platform.users.create).mockResolvedValue(person({ id: 'u3', name: 'ريم' }));
    renderScreen(<UsersPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'أضف حسابًا' }));
    const form = screen.getByRole('complementary', { name: 'شخص جديد' });
    await userEvent.type(within(form).getByLabelText('الاسم'), 'ريم');
    await userEvent.type(within(form).getByLabelText('البريد الإلكتروني'), 'reem@example.com');
    await userEvent.type(within(form).getByLabelText('كلمة المرور'), 'short');
    await userEvent.click(within(form).getByRole('button', { name: 'أضف' }));
    expect(await within(form).findByText('كلمة المرور 8 أحرف على الأقل.')).toBeInTheDocument();
    expect(api.platform.users.create).not.toHaveBeenCalled();

    await userEvent.type(within(form).getByLabelText('كلمة المرور'), '-and-longer');
    await userEvent.click(within(form).getByRole('button', { name: 'أضف' }));
    await waitFor(() =>
      expect(api.platform.users.create).toHaveBeenCalledWith({
        name: 'ريم',
        email: 'reem@example.com',
        password: 'short-and-longer',
        staffRoleId: undefined,
        locale: 'ar',
      }),
    );
    expect(await screen.findByText('أُضيف ريم.')).toBeInTheDocument();
  });

  it('shows only what the person may do', async () => {
    renderScreen(<UsersPage />, { permissions: ['users:view'] });
    await screen.findByRole('rowheader', { name: /سارة أحمد/ });
    expect(screen.queryByRole('button', { name: 'أضف حسابًا' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /تعديل/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /حذف/ })).not.toBeInTheDocument();
  });
});
