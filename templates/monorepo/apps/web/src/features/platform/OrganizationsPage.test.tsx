import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlatformOrganization } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { PlatformOrganizationPage } from './OrganizationPage';
import { OrganizationsPage } from './OrganizationsPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    platform: { organizations: { list: vi.fn(), get: vi.fn(), create: vi.fn(), update: vi.fn() } },
  },
}));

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
const PATHS = ['/platform/organizations/new', '/platform/organizations/:id'];
const AT = '/platform/organizations/o1';

beforeEach(async () => {
  const { api } = await import('@/api/client');
  vi.mocked(api.platform.organizations.list)
    .mockReset()
    .mockResolvedValue({
      data: [acme],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });
  vi.mocked(api.platform.organizations.get).mockReset().mockResolvedValue(acme);
  vi.mocked(api.platform.organizations.create).mockReset();
  vi.mocked(api.platform.organizations.update).mockReset();
});

describe('OrganizationsPage', () => {
  it('lists every organization with its owners and size, and asks the API for a view', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<OrganizationsPage />);
    const row = (await screen.findByRole('rowheader', { name: /Acme/ })).closest('tr')!;
    expect(within(row).getByText('sara@example.com')).toBeInTheDocument();
    expect(within(row).getByText('7')).toBeInTheDocument();
    expect(within(row).getByRole('link', { name: 'Acme' })).toHaveAttribute('href', AT);
    await userEvent.click(screen.getByRole('button', { name: 'موقوفة' }));
    await waitFor(() =>
      expect(api.platform.organizations.list).toHaveBeenLastCalledWith({
        page: 1,
        limit: 20,
        isActive: 'false',
      }),
    );
  });

  it('shows only what the person may do', async () => {
    renderScreen(<OrganizationsPage />, { permissions: ['organizations:view'] });
    await screen.findByRole('rowheader', { name: /Acme/ });
    expect(screen.queryByRole('link', { name: 'منشأة جديدة' })).not.toBeInTheDocument();
  });
});

describe('an organization’s page', () => {
  it('takes one on, with its owner’s email', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.platform.organizations.create).mockResolvedValue({ ...acme, name: 'Beta' });
    renderScreen(<PlatformOrganizationPage />, { path: PATHS });
    await userEvent.type(screen.getByLabelText('اسم المنشأة'), 'Beta');
    await userEvent.type(screen.getByLabelText('بريد مالكها'), 'owner@example');
    await userEvent.click(screen.getByRole('button', { name: 'أنشئ المنشأة' }));
    expect(await screen.findByText('اكتب بريدًا إلكترونيًا صحيحًا.')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('بريد مالكها'), '.com');
    await userEvent.click(screen.getByRole('button', { name: 'أنشئ المنشأة' }));
    await waitFor(() =>
      expect(api.platform.organizations.create).toHaveBeenCalledWith({
        name: 'Beta',
        ownerEmail: 'owner@example.com',
        locale: 'ar',
      }),
    );
  });

  it('suspends one after asking', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.platform.organizations.update).mockResolvedValue({ ...acme, isActive: false });
    renderScreen(<PlatformOrganizationPage />, { path: PATHS, at: AT });
    await userEvent.click(await screen.findByRole('button', { name: 'أوقفها' }));
    await userEvent.click(await screen.findByRole('button', { name: 'نعم، أوقفها' }));
    await waitFor(() =>
      expect(api.platform.organizations.update).toHaveBeenCalledWith('o1', { isActive: false }),
    );
    expect(await screen.findByText('أُوقفت Acme: لا يدخلها أعضاؤها.')).toBeInTheDocument();
  });

  it('is renamed, and only by who may', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.platform.organizations.update).mockResolvedValue({ ...acme, name: 'Acme Co' });
    const { unmount } = renderScreen(<PlatformOrganizationPage />, { path: PATHS, at: AT });
    await userEvent.type(await screen.findByLabelText('اسم المنشأة'), ' Co');
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    await waitFor(() =>
      expect(api.platform.organizations.update).toHaveBeenCalledWith('o1', { name: 'Acme Co' }),
    );
    unmount();
    renderScreen(<PlatformOrganizationPage />, {
      path: PATHS,
      at: AT,
      permissions: ['organizations:view'],
    });
    expect(await screen.findByLabelText('اسم المنشأة')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'أوقفها' })).not.toBeInTheDocument();
  });
});
