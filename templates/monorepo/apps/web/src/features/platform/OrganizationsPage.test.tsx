import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Page, PlatformOrganization } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { OrganizationsPage } from './OrganizationsPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: { platform: { organizations: { list: vi.fn(), create: vi.fn(), update: vi.fn() } } },
}));

const page = <T,>(data: T[]): Page<T> => ({
  data,
  meta: { total: data.length, page: 1, limit: 20, totalPages: 1 },
});
const acme: PlatformOrganization = {
  id: 'o1',
  name: 'Acme',
  locale: 'ar',
  crNumber: '1010123456',
  vatNumber: null,
  isActive: true,
  membersCount: 7,
  owners: [{ name: 'سارة', email: 'sara@example.com' }],
  createdAt: '2026-12-01T09:00:00Z',
  updatedAt: '2026-12-01T09:00:00Z',
};

describe('OrganizationsPage', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.platform.organizations.list).mockReset();
    vi.mocked(api.platform.organizations.list).mockResolvedValue(page([acme]));
  });

  it('lists every organization with its owners and size, and asks the API for a view', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<OrganizationsPage />);
    const row = (await screen.findByRole('rowheader', { name: /Acme/ })).closest('tr')!;
    expect(within(row).getByText('sara@example.com')).toBeInTheDocument();
    expect(within(row).getByText('7')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'موقوفة' }));
    await waitFor(() =>
      expect(api.platform.organizations.list).toHaveBeenLastCalledWith({
        page: 1,
        limit: 20,
        isActive: false,
      }),
    );
  });

  it('suspends an organization after asking', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.platform.organizations.update).mockResolvedValue({ ...acme, isActive: false });
    renderScreen(<OrganizationsPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'أوقف Acme' }));
    await userEvent.click(await screen.findByRole('button', { name: 'نعم، أوقفها' }));
    await waitFor(() =>
      expect(api.platform.organizations.update).toHaveBeenCalledWith('o1', { isActive: false }),
    );
    expect(await screen.findByText('أُوقفت Acme: لا يدخلها أعضاؤها.')).toBeInTheDocument();
  });

  it('takes an organization on, with its owner’s email', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.platform.organizations.create).mockResolvedValue({
      ...acme,
      id: 'o2',
      name: 'Beta',
    });
    renderScreen(<OrganizationsPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'منشأة جديدة' }));
    const form = screen.getByRole('complementary', { name: 'منشأة جديدة' });
    await userEvent.type(within(form).getByLabelText('اسم المنشأة'), 'Beta');
    await userEvent.type(within(form).getByLabelText('بريد مالكها'), 'owner@example.com');
    await userEvent.click(within(form).getByRole('button', { name: 'أنشئ المنشأة' }));
    await waitFor(() =>
      expect(api.platform.organizations.create).toHaveBeenCalledWith({
        name: 'Beta',
        ownerEmail: 'owner@example.com',
        locale: 'ar',
      }),
    );
  });

  it('shows only what the person may do', async () => {
    renderScreen(<OrganizationsPage />, { permissions: ['organizations:view'] });
    await screen.findByRole('rowheader', { name: /Acme/ });
    expect(screen.queryByRole('button', { name: 'منشأة جديدة' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'أوقف Acme' })).not.toBeInTheDocument();
  });
});
