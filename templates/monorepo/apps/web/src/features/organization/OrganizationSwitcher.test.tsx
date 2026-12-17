import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import type { Me } from '@starter/api-types';
import { session } from '@/api/client';
import { renderScreen } from '@/test/render';
import { OrganizationSwitcher } from './OrganizationSwitcher';

const mine = (id: string, name: string, isActive = true) => ({
  id,
  name,
  isActive,
  role: { id: `r-${id}`, name: 'المالك', isOwner: true },
  permissions: [],
});
const signIn = (organizations: ReturnType<typeof mine>[]) =>
  session.start({
    accessToken: 'a',
    refreshToken: 'r',
    expiresIn: 900,
    refreshExpiresAt: '',
    user: {
      id: 'u1',
      name: 'سارة',
      permissions: [],
      isAdmin: false,
      organizations,
    } as unknown as Me,
  });

describe('OrganizationSwitcher', () => {
  afterEach(() => session.end());

  it('is not there for someone in one organization', () => {
    signIn([mine('o1', 'Sara Co')]);
    renderScreen(<OrganizationSwitcher />);
    expect(screen.queryByLabelText('المنشأة التي تعمل فيها')).not.toBeInTheDocument();
  });

  it('moves the session to another organization', async () => {
    signIn([mine('o1', 'Sara Co'), mine('o2', 'Other Co'), mine('o3', 'Old Co', false)]);
    renderScreen(<OrganizationSwitcher />);
    const select = screen.getByLabelText('المنشأة التي تعمل فيها');
    expect(screen.getByRole('option', { name: 'Old Co (موقوفة)' })).toBeInTheDocument();
    await userEvent.selectOptions(select, 'o2');
    await waitFor(() => expect(session.get().organizationId).toBe('o2'));
    expect(await screen.findByText('تعمل الآن في Other Co.')).toBeInTheDocument();
  });
});
