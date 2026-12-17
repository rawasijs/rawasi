import { describe, expect, it, jest } from '@jest/globals';
import { renderHook } from '@testing-library/react-native';
// rawasi:feature organizations
import { act } from '@testing-library/react-native';
import { session } from '@/services/api';
import { useHomeStore, useMembersStore } from '@/store';
// rawasi:end organizations
import { useMoreData } from './useMoreData';

const org = (id: string, name: string) => ({
  id,
  name,
  isActive: true,
  role: { id: `r-${id}`, name: 'المالك', isOwner: true },
  permissions: [],
});
/** Signed in, with a staff role, in two organizations (where there are any), acting in the first. */
const signedIn = {
  status: 'signed-in',
  accessToken: 'a',
  organizationId: 'o1',
  user: {
    id: 'me',
    name: 'سارة',
    permissions: [],
    isAdmin: false,
    staffRole: { id: 's1', name: 'الدعم' },
    organizations: [org('o1', 'Sara Co'), org('o2', 'Other Co')],
  },
};
let mockState: Record<string, unknown> = signedIn;
jest.mock('@/services/api', () => ({
  api: { auth: { logout: jest.fn() } },
  session: {
    subscribe: () => () => undefined,
    get: () => mockState,
    chooseOrganization: jest.fn(),
  },
}));

describe('useMoreData', () => {
  it('shows the staff role under the name, or that there is none', async () => {
    mockState = {
      ...signedIn,
      organizationId: null,
      user: { ...signedIn.user, organizations: [] },
    };
    expect((await renderHook(() => useMoreData())).result.current.roleLine).toBe('الدعم');
    mockState = { ...mockState, user: { ...signedIn.user, organizations: [], staffRole: null } };
    expect((await renderHook(() => useMoreData())).result.current.roleLine).toBe('ليس من الفريق');
    mockState = signedIn;
  });
  // rawasi:feature organizations

  it('moves to another organization, and the people list starts again', async () => {
    useMembersStore
      .getState()
      .setPage({ data: [], meta: { total: 3, page: 1, limit: 20, totalPages: 1 } }, false);
    const { result } = await renderHook(() => useMoreData());
    expect(result.current.active?.name).toBe('Sara Co');
    expect(result.current.roleLine).toBe('المالك · Sara Co');
    await act(() => result.current.choose(result.current.organizations[1]!));
    expect(session.chooseOrganization).toHaveBeenCalledWith('o2');
    expect(useMembersStore.getState().status).toBe('idle');
    expect(useHomeStore.getState().stale).toBe(true);
  });

  it('does nothing for the organization already chosen', async () => {
    jest.mocked(session.chooseOrganization).mockClear();
    const { result } = await renderHook(() => useMoreData());
    await act(() => result.current.choose(result.current.organizations[0]!));
    expect(session.chooseOrganization).not.toHaveBeenCalled();
  });
  // rawasi:end organizations
});
