import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Invitation, Page, User } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { UsersPage } from './UsersPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    users: { list: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() },
    invitations: { list: vi.fn(), invite: vi.fn(), resend: vi.fn(), cancel: vi.fn() },
    roles: { lookup: vi.fn() },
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
  organizations: [],
  lastLoginAt: null,
  createdAt: '2026-12-01T09:00:00Z',
  updatedAt: '2026-12-01T09:00:00Z',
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
    vi.mocked(api.invitations.list).mockReset();
    vi.mocked(api.invitations.list).mockResolvedValue(page<Invitation>([]));
  });

  it('lists people with their role and status, 20 a page', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<UsersPage />);
    const row = (await screen.findByRole('rowheader', { name: /سارة أحمد/ })).closest('tr')!;
    expect(within(row).getByText('المبيعات')).toBeInTheDocument();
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
    await userEvent.click(await screen.findByRole('button', { name: 'أضف شخصًا' }));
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

  it('invites someone by email', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.invitations.invite).mockResolvedValue(invitation({ email: 'reem@example.com' }));
    renderScreen(<UsersPage />);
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
    renderScreen(<UsersPage />);
    const card = await screen.findByRole('region', { name: 'الدعوات' });
    expect(within(card).getByText('بانتظار القبول')).toBeInTheDocument();
    await userEvent.click(
      within(card).getByRole('button', { name: 'أعد إرسال دعوة sami@example.com' }),
    );
    expect(api.invitations.resend).toHaveBeenCalledWith('i1');
    await userEvent.click(within(card).getByRole('button', { name: 'ألغِ دعوة sami@example.com' }));
    await userEvent.click(await screen.findByRole('button', { name: 'نعم، ألغِها' }));
    await waitFor(() => expect(api.invitations.cancel).toHaveBeenCalledWith('i1'));
  });

  it('shows only what the person may do', async () => {
    renderScreen(<UsersPage />, { permissions: ['users:view'] });
    await screen.findByRole('rowheader', { name: /سارة أحمد/ });
    expect(screen.queryByRole('button', { name: 'أضف شخصًا' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'ادعُ شخصًا' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /تعديل/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /حذف/ })).not.toBeInTheDocument();
  });
});
