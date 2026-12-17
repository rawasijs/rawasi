import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me, Organization } from '@starter/api-types';
import type * as Client from '@/api/client';
import { session } from '@/api/client';
import { renderScreen } from '@/test/render';
import { OrganizationPage } from './OrganizationPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    organization: { get: vi.fn(), update: vi.fn(), create: vi.fn(), leave: vi.fn() },
    auth: { me: vi.fn(), signUpStatus: vi.fn() },
  },
}));

const mine = (id: string, name: string) => ({
  id,
  name,
  isActive: true,
  role: { id: `r-${id}`, name: 'المالك', isOwner: true },
  permissions: ['organization:view', 'organization:update'],
});
const me = (organizations = [mine('o1', 'Sara Co')]) =>
  ({
    id: 'u1',
    email: 'sara@example.com',
    name: 'سارة',
    mobile: null,
    locale: 'ar',
    isAdmin: false,
    twoFactor: false,
    staffRole: null,
    permissions: [],
    organizations,
  }) as Me;
const details: Organization = {
  id: 'o1',
  name: 'Sara Co',
  locale: 'ar',
  crNumber: null,
  vatNumber: null,
  isActive: true,
  membersCount: 4,
  createdAt: '2026-12-01T09:00:00Z',
  updatedAt: '2026-12-01T09:00:00Z',
};

describe('OrganizationPage', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.organization.get).mockResolvedValue(details);
    vi.mocked(api.auth.signUpStatus).mockResolvedValue({ open: false });
    vi.mocked(api.auth.me).mockResolvedValue(me());
    session.start({
      accessToken: 'a',
      refreshToken: 'r',
      expiresIn: 900,
      refreshExpiresAt: '',
      user: me(),
    });
  });
  afterEach(() => session.end());

  it('changes the organization’s name and official details', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.organization.update).mockResolvedValue({ ...details, crNumber: '1010123456' });
    renderScreen(<OrganizationPage />);
    expect(await screen.findByText('4 أعضاء')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/السجل التجاري/), '1010123456');
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    await waitFor(() =>
      expect(api.organization.update).toHaveBeenCalledWith({
        name: 'Sara Co',
        locale: 'ar',
        crNumber: '1010123456',
        vatNumber: null,
      }),
    );
    expect(await screen.findByText('حُفظت بيانات المنشأة.')).toBeInTheDocument();
  });

  it('leaves the organization, after asking', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.organization.leave).mockResolvedValue(undefined);
    vi.mocked(api.auth.me).mockResolvedValue(me([]));
    renderScreen(<OrganizationPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'غادر المنشأة' }));
    await userEvent.click(await screen.findByRole('button', { name: 'نعم، غادر' }));
    await waitFor(() => expect(api.organization.leave).toHaveBeenCalledWith('o1'));
    await waitFor(() => expect(session.get().organizationId).toBeNull());
  });

  it('makes another organization while the app takes sign-ups, and acts in it', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.auth.signUpStatus).mockResolvedValue({ open: true });
    vi.mocked(api.organization.create).mockResolvedValue(mine('o2', 'Sara Two'));
    vi.mocked(api.auth.me).mockResolvedValue(me([mine('o1', 'Sara Co'), mine('o2', 'Sara Two')]));
    renderScreen(<OrganizationPage />);
    const card = await screen.findByRole('region', { name: 'منشأة جديدة' });
    await userEvent.type(within(card).getByLabelText('اسم المنشأة'), 'Sara Two');
    await userEvent.click(within(card).getByRole('button', { name: 'أنشئ' }));
    await waitFor(() => expect(api.organization.create).toHaveBeenCalledWith({ name: 'Sara Two' }));
    await waitFor(() => expect(session.get().organizationId).toBe('o2'));
  });

  it('says so to someone in no organization', async () => {
    session.start({
      accessToken: 'a',
      refreshToken: 'r',
      expiresIn: 900,
      refreshExpiresAt: '',
      user: me([]),
    });
    renderScreen(<OrganizationPage />);
    expect(await screen.findByText('لست في أي منشأة')).toBeInTheDocument();
  });
});
